/**
 * Database backup → Telegram.
 *
 * A backup is one gzip-compressed JSON file holding every row of the
 * `site_data` (menu + restaurant info) and `stock` tables. It is sent to the
 * Telegram group every day by the cron job and on demand from Admin; restore
 * one with `npm run db:restore -- <file>`.
 *
 * Not included, on purpose:
 * - `admin_settings`: it holds the admin password hash, which must not be
 *   posted in a group chat. After a restore the password stays as it is.
 * - Uploaded images: they live in the Neon bucket, not in the database.
 */
import zlib from "zlib";
import { getPool, USE_DB } from "./storage.js";

export const BACKUP_TABLES = ["site_data", "stock"] as const;
export type BackupTable = (typeof BACKUP_TABLES)[number];

export interface BackupFile {
  app: "bopha-kitchen";
  version: 1;
  createdAt: string;
  tables: Record<BackupTable, Record<string, unknown>[]>;
}

/** "2026-12-19 17:00" in Phnom Penh time (UTC+7, no DST). */
function phnomPenhStamp(date: Date): { day: string; time: string } {
  const local = new Date(date.getTime() + 7 * 60 * 60 * 1000).toISOString();
  return { day: local.slice(0, 10), time: local.slice(11, 16) };
}

/** Pure: turns table rows into the gzip file, its name and a Telegram caption. */
export function packBackup(
  tables: BackupFile["tables"],
  date = new Date()
): { buffer: Buffer; filename: string; caption: string; file: BackupFile } {
  const file: BackupFile = { app: "bopha-kitchen", version: 1, createdAt: date.toISOString(), tables };
  const buffer = zlib.gzipSync(Buffer.from(JSON.stringify(file), "utf8"));
  const { day, time } = phnomPenhStamp(date);
  const menu = (tables.site_data[0]?.data as { items?: unknown[] } | undefined)?.items?.length ?? 0;
  const kb = Math.max(1, Math.round(buffer.length / 1024));
  const caption =
    `💾 <b>Backup database</b> — ${day} ${time}\n` +
    `🍽 មុខម្ហូប: ${menu} · 📦 ស្តុក: ${tables.stock.length} ជួរ · ${kb} KB\n` +
    `ស្តារវិញ: <code>npm run db:restore -- &lt;file&gt;</code>`;
  return { buffer, filename: `bopha-kitchen-backup-${day}-${time.replace(":", "")}.json.gz`, caption, file };
}

/** Pure: reads a backup (gzip or plain JSON) and checks its shape. Throws on bad input. */
export function unpackBackup(raw: Buffer): BackupFile {
  const isGzip = raw.length > 2 && raw[0] === 0x1f && raw[1] === 0x8b;
  const text = (isGzip ? zlib.gunzipSync(raw) : raw).toString("utf8");
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    throw new Error("This file is not a valid backup (not JSON).");
  }
  const f = parsed as Partial<BackupFile>;
  if (f?.app !== "bopha-kitchen" || f.version !== 1 || !f.tables) {
    throw new Error("This file is not a Bopha Kitchen backup (version 1).");
  }
  for (const t of BACKUP_TABLES) {
    if (!Array.isArray(f.tables[t])) throw new Error(`Backup is missing the "${t}" table.`);
  }
  const site = f.tables.site_data;
  if (site.length > 1 || (site[0] && typeof site[0].data !== "object")) {
    throw new Error("Backup has an invalid site_data row.");
  }
  for (const r of f.tables.stock) {
    const ok =
      typeof r.item_id === "string" &&
      Number.isInteger(r.remaining) && (r.remaining as number) >= 0 &&
      Number.isInteger(r.threshold) && (r.threshold as number) >= 0;
    if (!ok) throw new Error(`Backup has an invalid stock row: ${JSON.stringify(r).slice(0, 120)}`);
  }
  return f as BackupFile;
}

/** Reads all backed-up tables from Postgres. */
export async function createBackup(date = new Date()) {
  if (!USE_DB) throw new Error("Backup needs the Neon database (DATABASE_URL is not set).");
  const pool = getPool();
  const [site, stock] = await Promise.all([
    pool.query("SELECT id, data, updated_at FROM site_data ORDER BY id"),
    pool.query(
      "SELECT item_id, remaining, threshold, low_alert_sent, out_alert_sent, updated_at FROM stock ORDER BY item_id"
    ),
  ]);
  return packBackup({ site_data: site.rows, stock: stock.rows }, date);
}

/** Replaces the backed-up tables with the backup's rows, in one transaction. */
export async function restoreBackup(file: BackupFile): Promise<{ siteData: number; stock: number }> {
  if (!USE_DB) throw new Error("Restore needs the Neon database (DATABASE_URL is not set).");
  const client = await getPool().connect();
  try {
    await client.query("BEGIN");
    const site = file.tables.site_data[0];
    if (site) {
      await client.query(
        `INSERT INTO site_data (id, data, updated_at) VALUES (1, $1, now())
         ON CONFLICT (id) DO UPDATE SET data = EXCLUDED.data, updated_at = now()`,
        [JSON.stringify(site.data)]
      );
    } else {
      await client.query("DELETE FROM site_data");
    }
    await client.query("DELETE FROM stock");
    for (const r of file.tables.stock) {
      await client.query(
        `INSERT INTO stock (item_id, remaining, threshold, low_alert_sent, out_alert_sent, updated_at)
         VALUES ($1, $2, $3, $4, $5, now())`,
        [r.item_id, r.remaining, r.threshold, Boolean(r.low_alert_sent), Boolean(r.out_alert_sent)]
      );
    }
    await client.query("COMMIT");
    return { siteData: site ? 1 : 0, stock: file.tables.stock.length };
  } catch (err) {
    await client.query("ROLLBACK").catch(() => {});
    throw err;
  } finally {
    client.release();
  }
}

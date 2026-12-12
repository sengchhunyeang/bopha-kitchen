/**
 * Persistence for the admin panel.
 *
 * - Site data (restaurant info + menu) → Lakebase Postgres on Neon (DATABASE_URL),
 *   one JSONB document in the `site_data` table.
 * - Uploaded images → Neon Object Storage, private bucket "uploads" (AWS_* vars),
 *   served through /uploads/:name as a short-lived presigned redirect.
 *
 * When those env vars are missing (e.g. a fresh clone without Neon), it falls
 * back to local files: data/site-data.json and uploads/.
 */
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import pg from "pg";
import { Files } from "files-sdk";
import { neon } from "files-sdk/neon";
import { clampStock, decideAlert, initialFlags, type AlertType, type StockState } from "../src/utils/stock.js";

const ROOT_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const DATA_FILE = path.join(ROOT_DIR, "data", "site-data.json");
export const UPLOAD_DIR = path.join(ROOT_DIR, "uploads");
export const BUCKET = "uploads";

export const USE_DB = Boolean(process.env.DATABASE_URL);
// Bucket credentials. `neon env pull` writes AWS_* names; on Vercel, where some
// AWS_* names are reserved for its own runtime, set the NEON_S3_* names instead.
const S3 = {
  endpoint: process.env.NEON_S3_ENDPOINT || process.env.AWS_ENDPOINT_URL_S3,
  region: process.env.NEON_S3_REGION || process.env.AWS_REGION,
  accessKeyId: process.env.NEON_S3_ACCESS_KEY_ID || process.env.AWS_ACCESS_KEY_ID,
  secretAccessKey: process.env.NEON_S3_SECRET_ACCESS_KEY || process.env.AWS_SECRET_ACCESS_KEY,
};
export const USE_BUCKET = Boolean(S3.endpoint && S3.accessKeyId && S3.secretAccessKey);

/* ---------------------------------------------------------------- Postgres */

let pool: pg.Pool | null = null;

export function getPool(): pg.Pool {
  if (!pool) {
    // Pooled connection string (-pooler) for app traffic.
    pool = new pg.Pool({
      connectionString: process.env.DATABASE_URL,
      max: 5,
      idleTimeoutMillis: 10_000,
    });
    if (process.env.VERCEL) {
      // Vercel Fluid compute: release idle clients before the instance suspends.
      import("@vercel/functions")
        .then(({ attachDatabasePool }) => attachDatabasePool(pool!))
        .catch((err) => console.error("attachDatabasePool failed:", err));
    }
  }
  return pool;
}

/** Returns the stored document, or null if nothing has been saved yet. */
export async function readStoredSiteData(): Promise<unknown | null> {
  if (USE_DB) {
    const { rows } = await getPool().query<{ data: unknown }>(
      "SELECT data FROM site_data WHERE id = 1"
    );
    return rows[0]?.data ?? null;
  }
  if (fs.existsSync(DATA_FILE)) {
    return JSON.parse(fs.readFileSync(DATA_FILE, "utf8"));
  }
  return null;
}

export async function writeStoredSiteData(data: unknown): Promise<void> {
  if (USE_DB) {
    await getPool().query(
      `INSERT INTO site_data (id, data, updated_at) VALUES (1, $1::jsonb, now())
       ON CONFLICT (id) DO UPDATE SET data = EXCLUDED.data, updated_at = now()`,
      [JSON.stringify(data)]
    );
    return;
  }
  fs.mkdirSync(path.dirname(DATA_FILE), { recursive: true });
  const tmp = DATA_FILE + ".tmp";
  fs.writeFileSync(tmp, JSON.stringify(data, null, 2), "utf8");
  fs.renameSync(tmp, DATA_FILE);
}

export async function clearStoredSiteData(): Promise<void> {
  if (USE_DB) {
    await getPool().query("DELETE FROM site_data WHERE id = 1");
    return;
  }
  if (fs.existsSync(DATA_FILE)) fs.unlinkSync(DATA_FILE);
}

/* ---------------------------------------------------------- Object Storage */

let files: Files | null = null;
function getFiles(): Files {
  if (!files) files = new Files({
      adapter: neon({
        bucket: BUCKET,
        endpoint: S3.endpoint,
        region: S3.region,
        accessKeyId: S3.accessKeyId,
        secretAccessKey: S3.secretAccessKey,
      }),
    });
  return files;
}

const SAFE_NAME = /^[A-Za-z0-9._-]+$/;
export function isSafeUploadName(name: string) {
  return SAFE_NAME.test(name) && !name.startsWith(".");
}

/** Stores an image and returns the site-relative URL to use in the menu. */
export async function saveUpload(
  name: string,
  bytes: Buffer,
  contentType: string
): Promise<string> {
  if (USE_BUCKET) {
    await getFiles().upload(name, bytes, { contentType });
  } else {
    fs.mkdirSync(UPLOAD_DIR, { recursive: true });
    fs.writeFileSync(path.join(UPLOAD_DIR, name), bytes);
  }
  return `/uploads/${name}`;
}

/** Presigned GET URL for a bucket object (null if the object does not exist). */
export async function signedUploadUrl(name: string): Promise<string | null> {
  const f = getFiles();
  if (!(await f.exists(name))) return null;
  return f.url(name, { expiresIn: 3600 });
}

export function storageSummary() {
  return {
    siteData: USE_DB ? "neon-postgres" : "local-file",
    uploads: USE_BUCKET ? "neon-object-storage" : "local-folder",
  };
}

/* ------------------------------------------------------------------- Stock */


const STOCK_FILE = path.join(ROOT_DIR, "data", "stock.json");

export interface StockRow extends StockState {
  itemId: string;
  updatedAt: string;
}

export interface StockChange {
  /** Add/subtract (Quick Add, −1 sold). */
  delta?: number;
  /** Set an exact value (manual edit). */
  remaining?: number;
  threshold?: number;
}

type DbStockRow = {
  item_id: string;
  remaining: number;
  threshold: number;
  low_alert_sent: boolean;
  out_alert_sent: boolean;
  updated_at: Date | string;
};

const fromDb = (r: DbStockRow): StockRow => ({
  itemId: r.item_id,
  remaining: r.remaining,
  threshold: r.threshold,
  lowAlertSent: r.low_alert_sent,
  outAlertSent: r.out_alert_sent,
  updatedAt: new Date(r.updated_at).toISOString(),
});

function readStockFile(): Record<string, StockRow> {
  return fs.existsSync(STOCK_FILE) ? JSON.parse(fs.readFileSync(STOCK_FILE, "utf8")) : {};
}
function writeStockFile(all: Record<string, StockRow>) {
  fs.mkdirSync(path.dirname(STOCK_FILE), { recursive: true });
  fs.writeFileSync(STOCK_FILE, JSON.stringify(all, null, 2), "utf8");
}

export async function listStock(): Promise<StockRow[]> {
  if (USE_DB) {
    const { rows } = await getPool().query<DbStockRow>(
      "SELECT item_id, remaining, threshold, low_alert_sent, out_alert_sent, updated_at FROM stock"
    );
    return rows.map(fromDb);
  }
  return Object.values(readStockFile());
}

/** Computes the new stock row and whether an alert is due (pure). */
function applyChange(itemId: string, prev: StockRow | null, change: StockChange) {
  if (!prev && change.remaining === undefined) {
    throw new StockError("This product is not tracked yet. Set its remaining stock first.");
  }
  const threshold = clampStock(change.threshold ?? prev?.threshold ?? 5);
  const base = change.remaining !== undefined ? change.remaining : prev!.remaining;
  const remaining = clampStock(base + (change.delta ?? 0));
  if (!prev) {
    // Starting to track: record the current state, no alert.
    return {
      row: { itemId, remaining, threshold, ...initialFlags({ remaining, threshold }) },
      alert: null as AlertType | null,
    };
  }
  const d = decideAlert(prev, { remaining, threshold });
  return {
    row: { itemId, remaining, threshold, lowAlertSent: d.lowAlertSent, outAlertSent: d.outAlertSent },
    alert: d.alert,
  };
}

export class StockError extends Error {}

/**
 * Applies a stock change atomically and returns the new row plus the alert
 * (if any) that this change triggered. The flags are already stored as "sent";
 * call `clearAlertFlag` if sending then fails, so it can be retried.
 */
export async function updateStock(
  itemId: string,
  change: StockChange
): Promise<{ before: StockRow | null; after: StockRow; alert: AlertType | null }> {
  if (USE_DB) {
    const client = await getPool().connect();
    try {
      await client.query("BEGIN");
      const { rows } = await client.query<DbStockRow>(
        "SELECT item_id, remaining, threshold, low_alert_sent, out_alert_sent, updated_at FROM stock WHERE item_id = $1 FOR UPDATE",
        [itemId]
      );
      const before = rows[0] ? fromDb(rows[0]) : null;
      const { row, alert } = applyChange(itemId, before, change);
      const saved = await client.query<DbStockRow>(
        `INSERT INTO stock (item_id, remaining, threshold, low_alert_sent, out_alert_sent, updated_at)
         VALUES ($1, $2, $3, $4, $5, now())
         ON CONFLICT (item_id) DO UPDATE SET remaining = EXCLUDED.remaining, threshold = EXCLUDED.threshold,
           low_alert_sent = EXCLUDED.low_alert_sent, out_alert_sent = EXCLUDED.out_alert_sent, updated_at = now()
         RETURNING item_id, remaining, threshold, low_alert_sent, out_alert_sent, updated_at`,
        [itemId, row.remaining, row.threshold, row.lowAlertSent, row.outAlertSent]
      );
      await client.query("COMMIT");
      return { before, after: fromDb(saved.rows[0]), alert };
    } catch (err) {
      await client.query("ROLLBACK").catch(() => {});
      throw err;
    } finally {
      client.release();
    }
  }
  const all = readStockFile();
  const before = all[itemId] ?? null;
  const { row, alert } = applyChange(itemId, before, change);
  const after = { ...row, updatedAt: new Date().toISOString() };
  all[itemId] = after;
  writeStockFile(all);
  return { before, after, alert };
}

/** Un-marks an alert whose Telegram send failed, so the next change retries it. */
export async function clearAlertFlag(itemId: string, type: AlertType): Promise<void> {
  const col = type === "out" ? "out_alert_sent" : "low_alert_sent";
  if (USE_DB) {
    await getPool().query(`UPDATE stock SET ${col} = false WHERE item_id = $1`, [itemId]);
    return;
  }
  const all = readStockFile();
  if (all[itemId]) {
    if (type === "out") all[itemId].outAlertSent = false;
    else all[itemId].lowAlertSent = false;
    writeStockFile(all);
  }
}

export async function deleteStock(itemId: string): Promise<void> {
  if (USE_DB) {
    await getPool().query("DELETE FROM stock WHERE item_id = $1", [itemId]);
    return;
  }
  const all = readStockFile();
  delete all[itemId];
  writeStockFile(all);
}

/* ---------------------------------------------------------- Admin settings */

const SETTINGS_FILE = path.join(ROOT_DIR, "data", "admin-settings.json");

export async function getSetting(key: string): Promise<string | null> {
  if (USE_DB) {
    try {
      const { rows } = await getPool().query<{ value: string }>(
        "SELECT value FROM admin_settings WHERE key = $1",
        [key]
      );
      return rows[0]?.value ?? null;
    } catch (err) {
      // Table not created yet (run `npm run db:migrate`): behave as "no setting".
      if ((err as { code?: string }).code === "42P01") return null;
      throw err;
    }
  }
  if (!fs.existsSync(SETTINGS_FILE)) return null;
  return (JSON.parse(fs.readFileSync(SETTINGS_FILE, "utf8")) as Record<string, string>)[key] ?? null;
}

/** Saves a setting; `null` deletes it. */
export async function setSetting(key: string, value: string | null): Promise<void> {
  if (USE_DB) {
    if (value === null) {
      await getPool().query("DELETE FROM admin_settings WHERE key = $1", [key]);
    } else {
      await getPool().query(
        `INSERT INTO admin_settings (key, value, updated_at) VALUES ($1, $2, now())
         ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_at = now()`,
        [key, value]
      );
    }
    return;
  }
  const all: Record<string, string> = fs.existsSync(SETTINGS_FILE)
    ? JSON.parse(fs.readFileSync(SETTINGS_FILE, "utf8"))
    : {};
  if (value === null) delete all[key];
  else all[key] = value;
  fs.mkdirSync(path.dirname(SETTINGS_FILE), { recursive: true });
  fs.writeFileSync(SETTINGS_FILE, JSON.stringify(all, null, 2), "utf8");
}

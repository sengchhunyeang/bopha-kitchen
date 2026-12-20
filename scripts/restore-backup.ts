// Restore a backup file downloaded from the Telegram group (or from Admin).
//
//   npm run db:restore -- path/to/bopha-kitchen-backup-2026-12-19-1700.json.gz
//       → shows what is in the file and which database it would replace (changes nothing)
//   npm run db:restore -- path/to/file.json.gz --yes
//       → replaces the menu/info and the whole stock table with the backup
//
// The database is the one in .env (DATABASE_URL). The admin password is not
// touched. Tip: restore into a Neon dev branch first and check the site.
import "dotenv/config";
import fs from "fs";
import { restoreBackup, unpackBackup } from "../server/backup.js";
import { getPool, USE_DB } from "../server/storage.js";

const args = process.argv.slice(2);
const filePath = args.find((a) => !a.startsWith("--"));
const confirmed = args.includes("--yes");

if (!filePath) {
  console.error("Usage: npm run db:restore -- <backup-file.json.gz> [--yes]");
  process.exit(1);
}
if (!USE_DB) {
  console.error("DATABASE_URL is not set in .env — nothing to restore into.");
  process.exit(1);
}

let file;
try {
  file = unpackBackup(fs.readFileSync(filePath));
} catch (err) {
  console.error(`Cannot read backup: ${err instanceof Error ? err.message : String(err)}`);
  process.exit(1);
}
const items = (file.tables.site_data[0]?.data as { items?: unknown[] } | undefined)?.items?.length ?? 0;
const host = new URL(process.env.DATABASE_URL!).host;

console.log(`Backup from:   ${file.createdAt}`);
console.log(`Contains:      ${items} menu items, ${file.tables.stock.length} stock rows`);
// The endpoint host identifies the branch for sure (NEON_BRANCH in .env may not
// match DATABASE_URL). Compare it with the branch's endpoint in the Neon console.
console.log(`Target:        ${host}`);
console.log(`               (check in the Neon console that this endpoint is the branch you mean)`);

if (!confirmed) {
  console.log("\nDry run — nothing changed. Add --yes to replace the data in the target database.");
  process.exit(0);
}

const r = await restoreBackup(file);
console.log(`\nRestored: site data ${r.siteData ? "replaced" : "cleared"}, ${r.stock} stock rows.`);
await getPool().end();

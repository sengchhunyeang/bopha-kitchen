// One-time import: copies local admin edits (data/site-data.json) into Postgres
// and local images (uploads/*) into the Neon "uploads" bucket, keeping the same
// file names so existing /uploads/... URLs keep working. Safe to re-run.
import "dotenv/config";
import fs from "fs";
import path from "path";
import { Files } from "files-sdk";
import { neon } from "files-sdk/neon";
import pg from "pg";

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname.replace(/^\/(\w:)/, "$1")), "..");
const dataFile = path.join(root, "data", "site-data.json");
const uploadDir = path.join(root, "uploads");

const client = new pg.Client({ connectionString: process.env.DATABASE_URL_UNPOOLED || process.env.DATABASE_URL });
await client.connect();
try {
  if (fs.existsSync(dataFile)) {
    const json = fs.readFileSync(dataFile, "utf8");
    JSON.parse(json); // validate
    const r = await client.query(
      "INSERT INTO site_data (id, data) VALUES (1, $1::jsonb) ON CONFLICT (id) DO NOTHING",
      [json]
    );
    console.log(r.rowCount ? "Imported data/site-data.json into site_data." : "site_data already has a row; left it unchanged.");
  } else {
    console.log("No data/site-data.json; the site will use src/data/menu.js defaults.");
  }
} finally {
  await client.end();
}

const files = new Files({ adapter: neon({ bucket: "uploads" }) });
const types: Record<string, string> = { png: "image/png", jpg: "image/jpeg", jpeg: "image/jpeg", webp: "image/webp", gif: "image/gif" };
for (const name of fs.existsSync(uploadDir) ? fs.readdirSync(uploadDir) : []) {
  const ext = name.split(".").pop()?.toLowerCase() ?? "";
  if (!types[ext]) continue;
  if (await files.exists(name)) {
    console.log(`bucket already has ${name}`);
    continue;
  }
  await files.upload(name, fs.readFileSync(path.join(uploadDir, name)), { contentType: types[ext] });
  console.log(`uploaded ${name} to bucket "uploads"`);
}

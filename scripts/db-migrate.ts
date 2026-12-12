// Applies db/schema.sql over the DIRECT (unpooled) connection, as recommended for migrations.
import "dotenv/config";
import fs from "fs";
import pg from "pg";

const url = process.env.DATABASE_URL_UNPOOLED || process.env.DATABASE_URL;
if (!url) {
  console.error("DATABASE_URL_UNPOOLED / DATABASE_URL is not set. Run `neon env pull` first.");
  process.exit(1);
}
const client = new pg.Client({ connectionString: url });
await client.connect();
try {
  await client.query(fs.readFileSync(new URL("../db/schema.sql", import.meta.url), "utf8"));
  const { rows } = await client.query(
    "SELECT table_name || '.' || column_name AS column_name, data_type FROM information_schema.columns WHERE table_name IN ('site_data','stock','admin_settings') ORDER BY ordinal_position"
  );
  console.log("Schema applied. columns:", rows.map((r) => `${r.column_name}:${r.data_type}`).join(", "));
} finally {
  await client.end();
}

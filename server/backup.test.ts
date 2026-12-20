import { test } from "node:test";
import assert from "node:assert/strict";
import zlib from "zlib";
import { packBackup, unpackBackup } from "./backup.js";

const tables = {
  site_data: [{ id: 1, data: { info: { name: { en: "Bopha", km: "បុប្ផា" } }, items: [{ id: "a" }, { id: "b" }] } }],
  stock: [{ item_id: "a", remaining: 3, threshold: 5, low_alert_sent: true, out_alert_sent: false }],
};

test("pack → unpack round trip keeps every row (incl. Khmer text)", () => {
  const { buffer } = packBackup(tables, new Date("2026-12-19T10:00:00Z"));
  const back = unpackBackup(buffer);
  assert.deepEqual(back.tables, tables);
  assert.equal(back.createdAt, "2026-12-19T10:00:00.000Z");
});

test("file name and caption use Phnom Penh time", () => {
  const { filename, caption } = packBackup(tables, new Date("2026-12-19T10:00:00Z"));
  assert.equal(filename, "bopha-kitchen-backup-2026-12-19-1700.json.gz");
  assert.match(caption, /2026-12-19 17:00/);
  assert.match(caption, /មុខម្ហូប: 2/);
  assert.match(caption, /ស្តុក: 1/);
});

test("output is gzip, and plain JSON is accepted too", () => {
  const { buffer, file } = packBackup(tables);
  assert.equal(buffer[0], 0x1f);
  assert.deepEqual(unpackBackup(Buffer.from(JSON.stringify(file))).tables, tables);
});

test("rejects files that are not a valid backup", () => {
  assert.throws(() => unpackBackup(Buffer.from("hello")), /not JSON/);
  assert.throws(() => unpackBackup(Buffer.from(JSON.stringify({ app: "x" }))), /not a Bopha Kitchen backup/);
  const bad = (stock: unknown[]) =>
    zlib.gzipSync(JSON.stringify({ app: "bopha-kitchen", version: 1, createdAt: "", tables: { site_data: [], stock } }));
  assert.throws(() => unpackBackup(bad([{ item_id: "a", remaining: -1, threshold: 1 }])), /invalid stock row/);
  assert.throws(() => unpackBackup(bad([{ item_id: 5, remaining: 1, threshold: 1 }])), /invalid stock row/);
  const noStock = Buffer.from(JSON.stringify({ app: "bopha-kitchen", version: 1, tables: { site_data: [] } }));
  assert.throws(() => unpackBackup(noStock), /missing the "stock" table/);
});

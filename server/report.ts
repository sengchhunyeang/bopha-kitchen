/**
 * Daily stock report as an Excel workbook (.xlsx), sent to Telegram.
 * Sheet 1 "សង្ខេប" (summary) · Sheet 2 "ស្តុក" (every product, worst first).
 */
import ExcelJS from "exceljs";
import { getStockStatus, STOCK_STATUS_LABEL, type StockStatus } from "../src/utils/stock.js";
import { escapeHtml, phnomPenhNow } from "./telegram.js";

export interface ReportItem {
  id: string;
  category: string;
  name: { en: string; km: string };
  priceUsd: number;
}
export interface ReportStock {
  itemId: string;
  remaining: number;
  threshold: number;
  updatedAt: string;
}

const CATEGORY_KM: Record<string, string> = { food: "ម្ហូប", drinks: "ភេសជ្ជៈ", desserts: "បង្អែម" };
const STATUS_ORDER: Record<StockStatus | "none", number> = { out: 0, low: 1, ok: 2, none: 3 };
const STATUS_FILL: Record<StockStatus | "none", { bg: string; fg: string }> = {
  ok: { bg: "FFE7F4EC", fg: "FF146C43" },
  low: { bg: "FFFFF3E0", fg: "FFB45309" },
  out: { bg: "FFFDECEA", fg: "FFB42318" },
  none: { bg: "FFF1F4F0", fg: "FF6B776F" },
};
const GREEN = "FF133A2C";
const FONT = "Khmer OS Battambang"; // Khmer-capable; Excel falls back if missing

/** yyyy-mm-dd in Phnom Penh time, for the file name. */
export function phnomPenhDate(date = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Phnom_Penh" }).format(date);
}

export function summarize(items: ReportItem[], stock: ReportStock[]) {
  const byId = new Map(stock.map((s) => [s.itemId, s]));
  const rows = items.map((it) => {
    const s = byId.get(it.id);
    const status: StockStatus | "none" = s ? getStockStatus(s) : "none";
    return { item: it, stock: s ?? null, status };
  });
  rows.sort(
    (a, b) =>
      STATUS_ORDER[a.status] - STATUS_ORDER[b.status] ||
      (a.stock?.remaining ?? 0) - (b.stock?.remaining ?? 0) ||
      a.item.name.en.localeCompare(b.item.name.en)
  );
  const count = { ok: 0, low: 0, out: 0, none: 0 };
  let value = 0;
  for (const r of rows) {
    count[r.status]++;
    if (r.stock) value += r.stock.remaining * r.item.priceUsd;
  }
  return { rows, count, value: Math.round(value * 100) / 100 };
}

export async function buildStockWorkbook(
  restaurantName: string,
  items: ReportItem[],
  stock: ReportStock[],
  date = new Date()
): Promise<{ buffer: Buffer; filename: string; caption: string }> {
  const { rows, count, value } = summarize(items, stock);
  const wb = new ExcelJS.Workbook();
  wb.creator = restaurantName;
  wb.created = date;

  /* ---------------- Sheet 1: summary ---------------- */
  const sum = wb.addWorksheet("សង្ខេប", { views: [{ showGridLines: false }] });
  sum.columns = [{ width: 34 }, { width: 18 }];
  sum.mergeCells("A1:B1");
  sum.getCell("A1").value = `${restaurantName} — របាយការណ៍ស្តុកប្រចាំថ្ងៃ`;
  sum.getCell("A1").font = { name: FONT, size: 14, bold: true, color: { argb: GREEN } };
  sum.getRow(1).height = 28;
  sum.mergeCells("A2:B2");
  sum.getCell("A2").value = `🕒 ${phnomPenhNow(date)} (Asia/Phnom_Penh)`;
  sum.getCell("A2").font = { name: FONT, size: 10, color: { argb: "FF526058" } };

  const summaryRows: Array<[string, number, StockStatus | "none" | null]> = [
    ["គ្រប់គ្រាន់ · OK", count.ok, "ok"],
    ["ជិតអស់ · Low", count.low, "low"],
    ["អស់ស្តុក · Out of stock", count.out, "out"],
    ["មិនទាន់តាមដាន · Not tracked", count.none, "none"],
    ["សរុបមុខម្ហូប · Total products", items.length, null],
  ];
  sum.addRow([]);
  const head = sum.addRow(["ស្ថានភាព · Status", "ចំនួន · Count"]);
  head.eachCell((c) => {
    c.font = { name: FONT, bold: true, color: { argb: "FFFFFFFF" } };
    c.fill = { type: "pattern", pattern: "solid", fgColor: { argb: GREEN } };
    c.alignment = { vertical: "middle" };
  });
  for (const [label, n, st] of summaryRows) {
    const r = sum.addRow([label, n]);
    r.getCell(1).font = { name: FONT, bold: st === null };
    r.getCell(2).font = { name: FONT, bold: true, color: st ? { argb: STATUS_FILL[st].fg } : undefined };
    r.getCell(2).alignment = { horizontal: "right" };
    if (st) r.getCell(1).fill = { type: "pattern", pattern: "solid", fgColor: { argb: STATUS_FILL[st].bg } };
  }
  const v = sum.addRow(["តម្លៃស្តុកសរុប · Stock value (USD)", value]);
  v.getCell(1).font = { name: FONT, bold: true };
  v.getCell(2).numFmt = '"$"#,##0.00';
  v.getCell(2).font = { name: FONT, bold: true };
  for (let i = 4; i <= sum.rowCount; i++) {
    sum.getRow(i).eachCell((c) => {
      c.border = { bottom: { style: "thin", color: { argb: "FFE3E7E2" } } };
    });
  }

  /* ---------------- Sheet 2: all products ---------------- */
  const ws = wb.addWorksheet("ស្តុក", { views: [{ state: "frozen", ySplit: 1 }] });
  ws.columns = [
    { header: "ល.រ · No.", key: "no", width: 8 },
    { header: "ផលិតផល · Product", key: "km", width: 32 },
    { header: "English name", key: "en", width: 32 },
    { header: "ប្រភេទ · Category", key: "cat", width: 14 },
    { header: "នៅសល់ · Remaining", key: "remaining", width: 14 },
    { header: "កម្រិតជូនដំណឹង · Threshold", key: "threshold", width: 18 },
    { header: "ស្ថានភាព · Status", key: "status", width: 16 },
    { header: "តម្លៃ · Price (USD)", key: "price", width: 14 },
    { header: "តម្លៃស្តុក · Value (USD)", key: "value", width: 16 },
    { header: "កែចុងក្រោយ · Updated", key: "updated", width: 20 },
  ];
  const header = ws.getRow(1);
  header.height = 24;
  header.eachCell((c) => {
    c.font = { name: FONT, bold: true, color: { argb: "FFFFFFFF" } };
    c.fill = { type: "pattern", pattern: "solid", fgColor: { argb: GREEN } };
    c.alignment = { vertical: "middle", wrapText: true };
  });

  rows.forEach((r, i) => {
    const row = ws.addRow({
      no: i + 1,
      km: r.item.name.km || r.item.name.en,
      en: r.item.name.en,
      cat: CATEGORY_KM[r.item.category] ?? r.item.category,
      remaining: r.stock?.remaining ?? null,
      threshold: r.stock?.threshold ?? null,
      status: r.status === "none" ? "មិនទាន់តាមដាន" : STOCK_STATUS_LABEL[r.status],
      price: r.item.priceUsd,
      value: r.stock ? Math.round(r.stock.remaining * r.item.priceUsd * 100) / 100 : null,
      updated: r.stock ? phnomPenhNow(new Date(r.stock.updatedAt)) : null,
    });
    row.eachCell({ includeEmpty: true }, (c) => {
      c.font = { name: FONT, size: 10 };
      c.border = { bottom: { style: "thin", color: { argb: "FFEEF1ED" } } };
    });
    const st = row.getCell("status");
    st.fill = { type: "pattern", pattern: "solid", fgColor: { argb: STATUS_FILL[r.status].bg } };
    st.font = { name: FONT, size: 10, bold: true, color: { argb: STATUS_FILL[r.status].fg } };
    st.alignment = { horizontal: "center" };
    row.getCell("price").numFmt = '"$"#,##0.00';
    row.getCell("value").numFmt = '"$"#,##0.00';
    for (const k of ["no", "remaining", "threshold"]) row.getCell(k).alignment = { horizontal: "center" };
  });
  ws.autoFilter = { from: { row: 1, column: 1 }, to: { row: 1, column: ws.columns.length } };

  const total = ws.addRow({ km: "សរុប · Total", value: value });
  total.getCell("km").font = { name: FONT, bold: true };
  total.getCell("value").font = { name: FONT, bold: true };
  total.getCell("value").numFmt = '"$"#,##0.00';
  total.eachCell({ includeEmpty: true }, (c) => {
    c.border = { top: { style: "medium", color: { argb: GREEN } } };
  });

  const buffer = Buffer.from(await wb.xlsx.writeBuffer());
  const filename = `bopha-kitchen-stock-${phnomPenhDate(date)}.xlsx`;
  const caption = [
    `📊 <b>របាយការណ៍ស្តុកប្រចាំថ្ងៃ</b> — ${escapeHtml(restaurantName)}`,
    `🕒 ${phnomPenhNow(date)}`,
    "",
    `🚨 អស់ស្តុក: <b>${count.out}</b>`,
    `⚠️ ជិតអស់: <b>${count.low}</b>`,
    `✅ គ្រប់គ្រាន់: <b>${count.ok}</b>`,
    count.none ? `➖ មិនទាន់តាមដាន: ${count.none}` : "",
    `💰 តម្លៃស្តុក: $${value.toFixed(2)}`,
  ]
    .filter((l, i, a) => l !== "" || (i > 0 && a[i - 1] !== ""))
    .join("\n");
  return { buffer, filename, caption };
}

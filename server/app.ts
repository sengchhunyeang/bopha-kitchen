import "dotenv/config";
import express from "express";
import { GoogleGenAI, ThinkingLevel } from "@google/genai";
import crypto from "crypto";
import {
  clearStoredSiteData,
  isSafeUploadName,
  readStoredSiteData,
  clearAlertFlag,
  deleteStock,
  listStock,
  StockError,
  updateStock,
  saveUpload,
  signedUploadUrl,
  storageSummary,
  UPLOAD_DIR,
  USE_BUCKET,
  USE_DB,
  writeStoredSiteData,
} from "./storage.js";
import {
  buildAlertMessage,
  buildSummaryMessage,
  sendTelegram,
  sendTelegramDocument,
  telegramConfigured,
} from "./telegram.js";
import { buildStockWorkbook, type ReportItem } from "./report.js";
import { createBackup } from "./backup.js";
import {
  changeAdminPassword,
  checkAdminPassword,
  MIN_PASSWORD_LENGTH,
  passwordSource,
} from "./auth.js";
import { getStockStatus, type AlertType } from "../src/utils/stock.js";
import {
  MENU_ITEMS as DEFAULT_MENU_ITEMS,
  RESTAURANT_INFO as DEFAULT_RESTAURANT_INFO,
} from "../src/data/menu.js";

// On Vercel the file system is read-only: without Neon env vars, saving is off.
const READ_ONLY_MESSAGE =
  "Saving needs Neon env vars (DATABASE_URL, NEON_S3_*) on Vercel. · មិនអាចរក្សាទុកបានទេ ត្រូវភ្ជាប់ Neon";
const canSaveData = () => USE_DB || !process.env.VERCEL;
const canSaveUploads = () => USE_BUCKET || !process.env.VERCEL;

// ---------------------------------------------------------------------------
// Editable site data (Admin panel). Stored in Neon Postgres (see storage.ts);
// falls back to the defaults in src/data/menu.js until the admin saves.
// ---------------------------------------------------------------------------
type SiteData = {
  info: typeof DEFAULT_RESTAURANT_INFO;
  items: typeof DEFAULT_MENU_ITEMS;
};

function defaultSiteData(): SiteData {
  return {
    info: structuredClone(DEFAULT_RESTAURANT_INFO),
    items: structuredClone(DEFAULT_MENU_ITEMS),
  };
}

async function loadSiteData(): Promise<SiteData> {
  const parsed = (await readStoredSiteData()) as SiteData | null;
  if (parsed && typeof parsed.info === "object" && Array.isArray(parsed.items)) {
    return parsed;
  }
  return defaultSiteData();
}

const CATEGORIES = ["food", "drinks", "desserts"];
const SPICE_LEVELS = ["none", "mild", "medium", "hot"];

function str(v: unknown): string {
  return typeof v === "string" ? v : "";
}
function biText(v: unknown): { en: string; km: string } {
  const o = (v ?? {}) as Record<string, unknown>;
  return { en: str(o.en), km: str(o.km) };
}

/** Validates and normalises data sent by the admin panel. Throws on bad input. */
function sanitizeSiteData(body: unknown): SiteData {
  const b = (body ?? {}) as { info?: Record<string, unknown>; items?: unknown };
  if (!b.info || typeof b.info !== "object") throw new Error("Missing restaurant info.");
  if (!Array.isArray(b.items)) throw new Error("Missing menu items.");
  const i = b.info;
  const khrRate = Number(i.khrRate);
  if (!Number.isFinite(khrRate) || khrRate <= 0) throw new Error("Exchange rate must be a positive number.");
  const social = (i.social ?? {}) as Record<string, unknown>;
  const info = {
    name: biText(i.name),
    foodType: biText(i.foodType),
    tagline: biText(i.tagline),
    address: biText(i.address),
    hours: biText(i.hours),
    phone: str(i.phone),
    phoneHref: str(i.phoneHref) || `tel:${str(i.phone).replace(/[^+\d]/g, "")}`,
    telegramHandle: str(i.telegramHandle).replace(/^@/, ""),
    mapUrl: str(i.mapUrl),
    heroImage: str(i.heroImage),
    khrRate,
    social: {
      facebook: str(social.facebook),
      instagram: str(social.instagram),
      telegramChannel: str(social.telegramChannel),
    },
  };
  if (!info.name.en.trim()) throw new Error("Restaurant name (EN) is required.");

  const seen = new Set<string>();
  const items = b.items.map((raw, idx) => {
    const it = (raw ?? {}) as Record<string, unknown>;
    const id = str(it.id).trim();
    if (!id) throw new Error(`Item #${idx + 1} is missing an ID.`);
    if (seen.has(id)) throw new Error(`Duplicate item ID "${id}".`);
    seen.add(id);
    const priceUsd = Number(it.priceUsd);
    if (!Number.isFinite(priceUsd) || priceUsd < 0) throw new Error(`"${id}": price must be 0 or more.`);
    const name = biText(it.name);
    if (!name.en.trim() && !name.km.trim()) throw new Error(`"${id}": name is required.`);
    const item: Record<string, unknown> = {
      id,
      category: CATEGORIES.includes(str(it.category)) ? str(it.category) : "food",
      name,
      description: biText(it.description),
      priceUsd: Math.round(priceUsd * 100) / 100,
      image: str(it.image).trim() || null,
      spiceLevel: SPICE_LEVELS.includes(str(it.spiceLevel)) ? str(it.spiceLevel) : "none",
      dietary: Array.isArray(it.dietary)
        ? it.dietary.map((d) => str(d).trim()).filter(Boolean)
        : [],
      serves: str(it.serves),
      soldOut: it.soldOut === true,
    };
    const khr = it.priceKhr === "" || it.priceKhr == null ? NaN : Number(it.priceKhr);
    if (Number.isFinite(khr) && khr >= 0) item.priceKhr = Math.round(khr);
    if (str(it.svgKey)) item.svgKey = str(it.svgKey);
    return item;
  });
  return { info, items: items as unknown as SiteData["items"] };
}


// Simple brute-force guard: max 10 wrong passwords per IP per 10 minutes.
const failedLogins = new Map<string, { count: number; until: number }>();
const FAIL_LIMIT = 10;
const FAIL_WINDOW_MS = 10 * 60 * 1000;

async function requireAdmin(req: express.Request, res: express.Response, next: express.NextFunction) {
  const ip = req.ip || "unknown";
  const now = Date.now();
  const f = failedLogins.get(ip);
  if (f && f.until > now && f.count >= FAIL_LIMIT) {
    res.status(429).json({ error: "Too many wrong passwords. Try again in 10 minutes." });
    return;
  }
  try {
    if ((await passwordSource()) === "none") {
      res.status(503).json({ error: "ADMIN_PASSWORD is not set on the server (.env)." });
      return;
    }
    if (!(await checkAdminPassword(String(req.get("x-admin-password") || "")))) {
      const cur = f && f.until > now ? f : { count: 0, until: now + FAIL_WINDOW_MS };
      cur.count++;
      failedLogins.set(ip, cur);
      res.status(401).json({ error: "Wrong admin password." });
      return;
    }
  } catch (err) {
    console.error("Admin auth check failed:", err);
    res.status(503).json({ error: "Could not check the password. Please try again." });
    return;
  }
  failedLogins.delete(ip);
  next();
}

function formatMenuContext(siteData: SiteData): string {
  const { info: RESTAURANT_INFO, items: MENU_ITEMS } = siteData;
  const rate = RESTAURANT_INFO.khrRate || 4100;
  const itemsText = MENU_ITEMS.map((item) => {
    const customKhr = (item as { priceKhr?: number }).priceKhr;
    const khr =
      typeof customKhr === "number"
        ? customKhr
        : Math.round((item.priceUsd * rate) / 100) * 100;
    return [
      `- ID: ${item.id}`,
      `  Name (EN): ${item.name.en} | Name (KM): ${item.name.km}`,
      `  Category: ${item.category}`,
      `  Price: $${item.priceUsd.toFixed(2)} (${khr.toLocaleString("en-US")} KHR)`,
      `  Spice Level: ${item.spiceLevel}`,
      `  Dietary: ${item.dietary.join(", ") || "Standard"}`,
      `  Serves: ${item.serves}`,
      `  Status: ${item.soldOut ? "SOLD OUT (unavailable)" : "Available"}`,
      `  Description (EN): ${item.description.en}`,
      `  Description (KM): ${item.description.km}`,
    ].join("\n");
  }).join("\n\n");

  return `RESTAURANT INFO:
Name: ${RESTAURANT_INFO.name.en} (${RESTAURANT_INFO.name.km})
Food Type: ${RESTAURANT_INFO.foodType.en}
Address: ${RESTAURANT_INFO.address.en}
Hours: ${RESTAURANT_INFO.hours.en}
Phone: ${RESTAURANT_INFO.phone}
Exchange Rate: 1 USD = ${rate} KHR

MENU ITEMS:
${itemsText}`;
}

function buildSystemInstruction(lang: string, siteData: SiteData): string {
  const RESTAURANT_INFO = siteData.info;
  return `You are the helpful menu assistant for ${RESTAURANT_INFO.name.en} (${RESTAURANT_INFO.name.km}) in Phnom Penh.
STRICT GROUNDING RULES:
1. Answer customer questions ONLY using the RESTAURANT INFO and MENU ITEMS listed below.
2. Never invent or mention any dish, drink, dessert, price, or ingredient that is not explicitly in the menu data below.
3. If an item is marked SOLD OUT (such as Pandan & Palm Sugar Custard if soldOut is true), clearly state that it is currently sold out and suggest available alternatives from the menu.
4. When recommending items, mention their exact prices in USD and KHR.
5. Reply in the same language as the customer's question (if they ask in Khmer, reply in natural Khmer; if they ask in English, reply in natural English; default language preference is "${lang === "km" ? "Khmer" : "English"}").
6. Keep answers concise (2-5 short sentences or clean bullet points) so they read effortlessly on a phone screen.

${formatMenuContext(siteData)}`;
}

/** Builds the Express app with all /api routes (used locally and on Vercel). */
export function createApp() {
  const app = express();

  // Image uploads from the admin panel (base64 JSON body, up to ~6 MB image).
  app.post(
    "/api/admin/upload",
    express.json({ limit: "9mb" }),
    requireAdmin,
    async (req, res) => {
      if (!canSaveUploads()) {
        res.status(501).json({ error: READ_ONLY_MESSAGE });
        return;
      }
      const dataUrl = str(req.body?.dataUrl);
      const m = dataUrl.match(/^data:image\/(png|jpe?g|webp|gif);base64,(.+)$/);
      if (!m) {
        res.status(400).json({ error: "Please upload a PNG, JPG, WEBP or GIF image." });
        return;
      }
      const ext = m[1] === "jpeg" ? "jpg" : m[1];
      const buf = Buffer.from(m[2], "base64");
      if (buf.length > 6 * 1024 * 1024) {
        res.status(413).json({ error: "Image is too large (max 6 MB)." });
        return;
      }
      const file = `${Date.now()}-${crypto.randomBytes(4).toString("hex")}.${ext}`;
      try {
        const url = await saveUpload(file, buf, `image/${ext === "jpg" ? "jpeg" : ext}`);
        res.json({ url });
      } catch (err) {
        console.error("Upload failed:", err);
        res.status(502).json({ error: "Could not store the image. Please try again." });
      }
    }
  );

  app.use(express.json({ limit: "1mb" }));
  // Uploaded images: Neon bucket (private) → redirect to a presigned URL.
  if (USE_BUCKET) {
    app.get("/uploads/:name", async (req, res) => {
      const name = req.params.name;
      if (!isSafeUploadName(name)) {
        res.status(400).end();
        return;
      }
      try {
        const url = await signedUploadUrl(name);
        if (!url) {
          res.status(404).end();
          return;
        }
        res.set("Cache-Control", "private, max-age=600");
        res.redirect(302, url);
      } catch (err) {
        console.error("Signed URL failed:", err);
        res.status(502).end();
      }
    });
  } else {
    app.use("/uploads", express.static(UPLOAD_DIR, { maxAge: "30d" }));
  }

  app.get("/api/site-data", async (_req, res) => {
    res.set("Cache-Control", "no-store");
    try {
      res.json(await loadSiteData());
    } catch (err) {
      console.error("Load site data failed:", err);
      res.status(500).json({ error: "Could not load menu data." });
    }
  });

  // Which storage backends are active (no secrets).
  app.get("/api/health", (_req, res) => {
    res.json({ ok: true, storage: storageSummary() });
  });

  app.post("/api/admin/login", requireAdmin, (_req, res) => {
    res.json({ ok: true });
  });

  app.get("/api/admin/password", requireAdmin, async (_req, res) => {
    res.json({ source: await passwordSource(), minLength: MIN_PASSWORD_LENGTH });
  });

  // Change the admin password. Body: { currentPassword, newPassword }
  app.post("/api/admin/password", requireAdmin, async (req, res) => {
    const { currentPassword, newPassword } = req.body ?? {};
    if (typeof currentPassword !== "string" || typeof newPassword !== "string") {
      res.status(400).json({ error: "currentPassword and newPassword are required." });
      return;
    }
    if (!(await checkAdminPassword(currentPassword))) {
      res.status(400).json({ error: "ពាក្យសម្ងាត់បច្ចុប្បន្នមិនត្រឹមត្រូវ · Current password is wrong." });
      return;
    }
    if (newPassword.length < MIN_PASSWORD_LENGTH || newPassword.length > 200) {
      res.status(400).json({
        error: `ពាក្យសម្ងាត់ថ្មីត្រូវមានយ៉ាងតិច ${MIN_PASSWORD_LENGTH} តួ · New password must be at least ${MIN_PASSWORD_LENGTH} characters.`,
      });
      return;
    }
    if (newPassword === currentPassword) {
      res.status(400).json({ error: "ពាក្យសម្ងាត់ថ្មីដូចចាស់ · New password is the same as the current one." });
      return;
    }
    if (!canSaveData()) {
      res.status(501).json({ error: READ_ONLY_MESSAGE });
      return;
    }
    try {
      await changeAdminPassword(newPassword);
      res.json({ ok: true });
    } catch (err) {
      console.error("Change password failed:", err);
      res.status(502).json({ error: "Could not save the new password. Please try again." });
    }
  });

  app.put("/api/admin/site-data", requireAdmin, async (req, res) => {
    if (!canSaveData()) {
      res.status(501).json({ error: READ_ONLY_MESSAGE });
      return;
    }
    let clean: SiteData;
    try {
      clean = sanitizeSiteData(req.body);
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : "Invalid data." });
      return;
    }
    try {
      await writeStoredSiteData(clean);
      res.json({ ok: true, data: clean });
    } catch (err) {
      console.error("Save site data failed:", err);
      res.status(502).json({ error: "Could not save to the database. Please try again." });
    }
  });

  app.post("/api/admin/reset", requireAdmin, async (_req, res) => {
    if (!canSaveData()) {
      res.status(501).json({ error: READ_ONLY_MESSAGE });
      return;
    }
    try {
      await clearStoredSiteData();
      res.json({ ok: true, data: defaultSiteData() });
    } catch (err) {
      console.error("Reset failed:", err);
      res.status(502).json({ error: "Could not reset the database. Please try again." });
    }
  });

  /* ---------------------------------------------------------------- Stock */

  const MAX_STOCK = 1_000_000;
  const isCount = (v: unknown) => typeof v === "number" && Number.isInteger(v) && v >= 0 && v <= MAX_STOCK;
  const isDelta = (v: unknown) =>
    typeof v === "number" && Number.isInteger(v) && Math.abs(v) <= MAX_STOCK;

  async function itemName(itemId: string): Promise<string | null> {
    const data = await loadSiteData();
    const item = (data.items as Array<{ id: string; name: { en: string; km: string } }>).find(
      (it) => it.id === itemId
    );
    return item ? item.name.km || item.name.en : null;
  }

  app.get("/api/admin/stock", requireAdmin, async (_req, res) => {
    try {
      res.set("Cache-Control", "no-store");
      res.json({ telegram: { configured: telegramConfigured() }, stock: await listStock() });
    } catch (err) {
      console.error("List stock failed:", err);
      res.status(502).json({ error: "Could not load stock." });
    }
  });

  // Manual edit / Quick Add / −1 sold. Body: { remaining? , delta? , threshold? }
  app.post("/api/admin/stock/:itemId", requireAdmin, async (req, res) => {
    const itemId = String(req.params.itemId);
    const { remaining, delta, threshold } = req.body ?? {};
    if (remaining === undefined && delta === undefined && threshold === undefined) {
      res.status(400).json({ error: "Send remaining, delta or threshold." });
      return;
    }
    if (remaining !== undefined && !isCount(remaining)) {
      res.status(400).json({ error: "remaining must be a whole number ≥ 0." });
      return;
    }
    if (threshold !== undefined && !isCount(threshold)) {
      res.status(400).json({ error: "threshold must be a whole number ≥ 0." });
      return;
    }
    if (delta !== undefined && !isDelta(delta)) {
      res.status(400).json({ error: "delta must be a whole number." });
      return;
    }
    const name = await itemName(itemId).catch(() => null);
    if (!name) {
      res.status(404).json({ error: "Unknown menu item." });
      return;
    }

    let result: Awaited<ReturnType<typeof updateStock>>;
    try {
      result = await updateStock(itemId, { remaining, delta, threshold });
    } catch (err) {
      if (err instanceof StockError) {
        res.status(400).json({ error: err.message });
        return;
      }
      console.error("Update stock failed:", err);
      res.status(502).json({ error: "Could not save stock." });
      return;
    }

    // The stock change is already saved. Telegram runs after and never undoes it.
    let alert: { type: AlertType; ok: boolean; error?: string } | null = null;
    if (result.alert) {
      const sent = await sendTelegram(
        buildAlertMessage(result.alert, {
          name,
          remaining: result.after.remaining,
          threshold: result.after.threshold,
        })
      );
      alert = sent.ok
        ? { type: result.alert, ok: true }
        : { type: result.alert, ok: false, error: sent.error };
      if (!sent.ok) {
        // Let the next change try again instead of losing the alert.
        await clearAlertFlag(itemId, result.alert).catch((e) =>
          console.error("clearAlertFlag failed:", e)
        );
        if (result.alert === "out") result.after.outAlertSent = false;
        else result.after.lowAlertSent = false;
      }
    }
    res.json({ stock: result.after, alert });
  });

  app.delete("/api/admin/stock/:itemId", requireAdmin, async (req, res) => {
    try {
      await deleteStock(String(req.params.itemId));
      res.json({ ok: true });
    } catch (err) {
      console.error("Delete stock failed:", err);
      res.status(502).json({ error: "Could not stop tracking this product." });
    }
  });

  // Sends one Telegram message. Body: { type: "low" | "out" | "test", name?, remaining?, threshold? }
  app.post("/api/notify", requireAdmin, async (req, res) => {
    const { type, name, remaining, threshold } = req.body ?? {};
    let text: string;
    if (type === "test") {
      text = `✅ <b>សាកល្បង Telegram Bot</b>
ការជូនដំណឹងស្តុកដំណើរការហើយ។
🕒 ${new Intl.DateTimeFormat(
        "en-GB",
        { timeZone: "Asia/Phnom_Penh", dateStyle: "short", timeStyle: "short" }
      ).format(new Date())}`;
    } else if (type === "low" || type === "out") {
      if (typeof name !== "string" || !name.trim() || name.length > 200) {
        res.status(400).json({ error: "name must be a non-empty string." });
        return;
      }
      if (!isCount(remaining) || !isCount(threshold)) {
        res.status(400).json({ error: "remaining and threshold must be whole numbers ≥ 0." });
        return;
      }
      text = buildAlertMessage(type, { name: name.trim(), remaining, threshold });
    } else {
      res.status(400).json({ error: 'type must be "low", "out" or "test".' });
      return;
    }
    const sent = await sendTelegram(text);
    res.status(sent.ok ? 200 : 502).json(sent);
  });

  // 📋 Daily summary: every Low / Out-of-stock product in one message.
  async function sendStockSummary() {
    const [rows, data] = await Promise.all([listStock(), loadSiteData()]);
    const names = new Map(
      (data.items as Array<{ id: string; name: { en: string; km: string } }>).map((it) => [
        it.id,
        it.name.km || it.name.en,
      ])
    );
    const list = rows
      .filter((r) => names.has(r.itemId))
      .map((r) => ({ ...r, name: names.get(r.itemId)!, status: getStockStatus(r) }))
      .filter((r): r is typeof r & { status: "low" | "out" } => r.status !== "ok")
      .sort((a, b) => a.remaining - b.remaining);
    const sent = await sendTelegram(buildSummaryMessage(list, new Date(), rows.length));
    return { ...sent, count: list.length, tracked: rows.length };
  }

  app.post("/api/admin/stock-summary", requireAdmin, async (_req, res) => {
    try {
      const r = await sendStockSummary();
      res.status(r.ok ? 200 : 502).json(r);
    } catch (err) {
      console.error("Stock summary failed:", err);
      res.status(502).json({ ok: false, error: "Could not build the summary." });
    }
  });

  // 📊 Excel stock report (.xlsx): built from the menu + stock table.
  async function buildExcelReport() {
    const [rows, data] = await Promise.all([listStock(), loadSiteData()]);
    const info = data.info as { name: { en: string } };
    return buildStockWorkbook(info.name.en || "Bopha Kitchen", data.items as ReportItem[], rows);
  }

  async function sendExcelReport() {
    const { buffer, filename, caption } = await buildExcelReport();
    const sent = await sendTelegramDocument(buffer, filename, caption);
    return { ...sent, filename, bytes: buffer.length };
  }

  // Send the Excel report to Telegram now (admin button).
  app.post("/api/admin/stock-report", requireAdmin, async (_req, res) => {
    try {
      const r = await sendExcelReport();
      res.status(r.ok ? 200 : 502).json(r);
    } catch (err) {
      console.error("Excel report failed:", err);
      res.status(502).json({ ok: false, error: "Could not build the Excel report." });
    }
  });

  // Download the same Excel file in the browser (admin button).
  app.get("/api/admin/stock-report.xlsx", requireAdmin, async (_req, res) => {
    try {
      const { buffer, filename } = await buildExcelReport();
      res.set({
        "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "Content-Disposition": `attachment; filename="${filename}"`,
        "Cache-Control": "no-store",
      });
      res.send(buffer);
    } catch (err) {
      console.error("Excel download failed:", err);
      res.status(502).json({ error: "Could not build the Excel report." });
    }
  });

  // Automatic daily report at 17:00 Phnom Penh, called by Vercel Cron (see
  // vercel.json "crons"). Vercel sends "Authorization: Bearer <CRON_SECRET>".
  app.get("/api/cron/daily-report", async (req, res) => {
    const secret = (process.env.CRON_SECRET || "").trim();
    const given = String(req.get("authorization") || "");
    const expected = `Bearer ${secret}`;
    const ok =
      secret.length > 0 &&
      given.length === expected.length &&
      crypto.timingSafeEqual(Buffer.from(given), Buffer.from(expected));
    if (!ok) {
      res.status(401).json({ error: "Unauthorized" });
      return;
    }
    // Report and backup run independently: one failing never skips the other.
    const [report, backup] = await Promise.all([
      sendExcelReport().catch((err) => {
        console.error("[cron] daily report failed:", err);
        return { ok: false as const, error: "Daily report failed." };
      }),
      sendBackup().catch((err) => {
        console.error("[cron] daily backup failed:", err);
        return { ok: false as const, error: "Daily backup failed." };
      }),
    ]);
    console.log("[cron] daily report:", JSON.stringify(report), "backup:", JSON.stringify(backup));
    res.status(report.ok && backup.ok ? 200 : 502).json({ ok: report.ok && backup.ok, report, backup });
  });

  // 💾 Database backup (.json.gz) → Telegram group. Also part of the daily cron.
  async function sendBackup() {
    const { buffer, filename, caption } = await createBackup();
    const sent = await sendTelegramDocument(buffer, filename, caption, "application/gzip");
    return { ...sent, filename, bytes: buffer.length };
  }

  app.post("/api/admin/backup", requireAdmin, async (_req, res) => {
    try {
      const r = await sendBackup();
      res.status(r.ok ? 200 : 502).json(r);
    } catch (err) {
      console.error("Backup failed:", err);
      res.status(502).json({ ok: false, error: err instanceof Error ? err.message : "Backup failed." });
    }
  });

  app.get("/api/admin/backup.json.gz", requireAdmin, async (_req, res) => {
    try {
      const { buffer, filename } = await createBackup();
      res.set({
        "Content-Type": "application/gzip",
        "Content-Disposition": `attachment; filename="${filename}"`,
        "Cache-Control": "no-store",
      });
      res.send(buffer);
    } catch (err) {
      console.error("Backup download failed:", err);
      res.status(502).json({ error: err instanceof Error ? err.message : "Backup failed." });
    }
  });

  app.post("/api/ask-menu", async (req, res) => {
    const question =
      typeof req.body?.question === "string" ? req.body.question.trim() : "";
    const lang = req.body?.lang === "km" ? "km" : "en";
    const history = Array.isArray(req.body?.history) ? req.body.history : [];

    if (!question) {
      res.status(400).json({ error: "Please enter a question about the menu." });
      return;
    }

    const apiKey = (process.env.GEMINI_API_KEY || process.env.API_KEY || "").trim();
    if (!apiKey || apiKey === "MY_GEMINI_API_KEY") {
      res.status(503).json({
        error:
          "Gemini API key is not configured yet. Please add GEMINI_API_KEY in Settings > Secrets.",
      });
      return;
    }

    try {
      const ai = new GoogleGenAI({
        apiKey,
        httpOptions: {
          timeout: 15000,
          headers: {
            "User-Agent": "aistudio-build",
          },
        },
      });

      const recentHistory = history
        .slice(-6)
        .filter(
          (m: { role?: string; text?: string }) =>
            (m?.role === "user" || m?.role === "model") &&
            typeof m?.text === "string" &&
            m.text.trim().length > 0
        )
        .map((m: { role: string; text: string }) => ({
          role: m.role,
          parts: [{ text: m.text }],
        }));

      const contents =
        recentHistory.length > 0
          ? [...recentHistory, { role: "user", parts: [{ text: question }] }]
          : question;

      const response = await ai.models.generateContent({
        model: "gemini-4-hydrogen",
        contents,
        config: {
          systemInstruction: buildSystemInstruction(lang, await loadSiteData()),
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        },
      });

      const answer = response.text?.trim();
      if (!answer) {
        res.status(502).json({
          error: "The menu assistant returned an empty response. Please try again.",
        });
        return;
      }

      res.json({ answer });
    } catch (err: unknown) {
      const status =
        typeof (err as { status?: number })?.status === "number"
          ? (err as { status: number }).status
          : 500;
      const rawMessage =
        err instanceof Error ? err.message : "Failed to query Gemini API.";
      console.error("Ask the menu error:", status, rawMessage);

      if (status === 400 || status === 403 || rawMessage.includes("API_KEY_INVALID") || rawMessage.includes("PERMISSION_DENIED")) {
        res.status(status === 400 ? 400 : 403).json({
          error:
            "Unable to verify the Gemini API key. Please check GEMINI_API_KEY in Settings > Secrets.",
        });
        return;
      }

      if (status === 429 || rawMessage.includes("RESOURCE_EXHAUSTED")) {
        res.status(429).json({
          error: "Menu assistant is temporarily busy. Please try again in a few seconds.",
        });
        return;
      }

      res.status(502).json({
        error: "Unable to reach the menu assistant right now. Please try again.",
      });
    }
  });

  return app;
}

import "dotenv/config";
import express from "express";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { GoogleGenAI, ThinkingLevel } from "@google/genai";
import crypto from "crypto";
import {
  MENU_ITEMS as DEFAULT_MENU_ITEMS,
  RESTAURANT_INFO as DEFAULT_RESTAURANT_INFO,
} from "../src/data/menu.js";

const __filename = fileURLToPath(import.meta.url);
const ROOT_DIR = path.resolve(path.dirname(__filename), "..");

// On Vercel the file system is read-only, so admin saves/uploads are disabled
// there until a cloud storage backend is connected.
const READ_ONLY_FS = Boolean(process.env.VERCEL);
const READ_ONLY_MESSAGE =
  "Saving is not available on Vercel yet (read-only file system). Edit on your computer, or connect cloud storage. · មិនអាចរក្សាទុកនៅលើ Vercel បានទេ";

// ---------------------------------------------------------------------------
// Editable site data (Admin panel). Stored in data/site-data.json; falls back
// to the defaults in src/data/menu.js until the admin saves for the first time.
// ---------------------------------------------------------------------------
const DATA_DIR = path.resolve(ROOT_DIR, "data");
const DATA_FILE = path.join(DATA_DIR, "site-data.json");
const UPLOAD_DIR = path.resolve(ROOT_DIR, "uploads");

type SiteData = {
  info: typeof DEFAULT_RESTAURANT_INFO;
  items: typeof DEFAULT_MENU_ITEMS;
};

function loadSiteData(): SiteData {
  try {
    if (fs.existsSync(DATA_FILE)) {
      const parsed = JSON.parse(fs.readFileSync(DATA_FILE, "utf8"));
      if (parsed && typeof parsed.info === "object" && Array.isArray(parsed.items)) {
        return parsed as SiteData;
      }
    }
  } catch (err) {
    console.error("Could not read site data, using defaults:", err);
  }
  return {
    info: structuredClone(DEFAULT_RESTAURANT_INFO),
    items: structuredClone(DEFAULT_MENU_ITEMS),
  };
}

let siteData: SiteData = loadSiteData();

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

function saveSiteData(data: SiteData) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  const tmp = DATA_FILE + ".tmp";
  fs.writeFileSync(tmp, JSON.stringify(data, null, 2), "utf8");
  fs.renameSync(tmp, DATA_FILE);
  siteData = data;
}

function adminPassword(): string {
  return (process.env.ADMIN_PASSWORD || "").trim();
}

function isAdmin(req: express.Request): boolean {
  const expected = adminPassword();
  const given = String(req.get("x-admin-password") || "");
  if (!expected || !given) return false;
  const a = crypto.createHash("sha256").update(given).digest();
  const b = crypto.createHash("sha256").update(expected).digest();
  return crypto.timingSafeEqual(a, b);
}

function requireAdmin(req: express.Request, res: express.Response, next: express.NextFunction) {
  if (!adminPassword()) {
    res.status(503).json({ error: "ADMIN_PASSWORD is not set on the server (.env)." });
    return;
  }
  if (!isAdmin(req)) {
    res.status(401).json({ error: "Wrong admin password." });
    return;
  }
  next();
}

function formatMenuContext(): string {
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

function buildSystemInstruction(lang: string): string {
  const RESTAURANT_INFO = siteData.info;
  return `You are the helpful menu assistant for ${RESTAURANT_INFO.name.en} (${RESTAURANT_INFO.name.km}) in Phnom Penh.
STRICT GROUNDING RULES:
1. Answer customer questions ONLY using the RESTAURANT INFO and MENU ITEMS listed below.
2. Never invent or mention any dish, drink, dessert, price, or ingredient that is not explicitly in the menu data below.
3. If an item is marked SOLD OUT (such as Pandan & Palm Sugar Custard if soldOut is true), clearly state that it is currently sold out and suggest available alternatives from the menu.
4. When recommending items, mention their exact prices in USD and KHR.
5. Reply in the same language as the customer's question (if they ask in Khmer, reply in natural Khmer; if they ask in English, reply in natural English; default language preference is "${lang === "km" ? "Khmer" : "English"}").
6. Keep answers concise (2-5 short sentences or clean bullet points) so they read effortlessly on a phone screen.

${formatMenuContext()}`;
}

/** Builds the Express app with all /api routes (used locally and on Vercel). */
export function createApp() {
  const app = express();

  // Image uploads from the admin panel (base64 JSON body, up to ~6 MB image).
  app.post(
    "/api/admin/upload",
    express.json({ limit: "9mb" }),
    requireAdmin,
    (req, res) => {
      if (READ_ONLY_FS) {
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
      fs.mkdirSync(UPLOAD_DIR, { recursive: true });
      const file = `${Date.now()}-${crypto.randomBytes(4).toString("hex")}.${ext}`;
      fs.writeFileSync(path.join(UPLOAD_DIR, file), buf);
      res.json({ url: `/uploads/${file}` });
    }
  );

  app.use(express.json({ limit: "1mb" }));
  app.use("/uploads", express.static(UPLOAD_DIR, { maxAge: "30d" }));

  app.get("/api/site-data", (_req, res) => {
    res.set("Cache-Control", "no-store");
    res.json(siteData);
  });

  app.post("/api/admin/login", requireAdmin, (_req, res) => {
    res.json({ ok: true });
  });

  app.put("/api/admin/site-data", requireAdmin, (req, res) => {
    if (READ_ONLY_FS) {
      res.status(501).json({ error: READ_ONLY_MESSAGE });
      return;
    }
    try {
      const clean = sanitizeSiteData(req.body);
      saveSiteData(clean);
      res.json({ ok: true, data: clean });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : "Invalid data." });
    }
  });

  app.post("/api/admin/reset", requireAdmin, (_req, res) => {
    if (READ_ONLY_FS) {
      res.status(501).json({ error: READ_ONLY_MESSAGE });
      return;
    }
    if (fs.existsSync(DATA_FILE)) fs.unlinkSync(DATA_FILE);
    siteData = loadSiteData();
    res.json({ ok: true, data: siteData });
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
          systemInstruction: buildSystemInstruction(lang),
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

/**
 * Adds 100 sample dishes (Khmer + English) with stock, through the real admin
 * API, so the normal Telegram low-stock alerts fire. Use on a Neon DEV branch.
 *
 *   npm run seed:sample            # add 100 sample dishes + stock (sends alerts)
 *   npm run seed:sample -- --direct  # same data, written straight to Postgres (no alerts, fast)
 *   npm run seed:sample -- --remove  # remove every "sample-" dish and its stock
 *
 * Needs the dev server running (npm run dev) and ADMIN_PASSWORD in .env.
 */
import "dotenv/config";
import pg from "pg";
import { initialFlags } from "../src/utils/stock.js";

const BASE = process.env.SEED_BASE_URL || "http://localhost:3000";
const PW = process.env.ADMIN_PASSWORD || "";
const PREFIX = "sample-";
const ALERT_GAP_MS = 3200; // Telegram allows ~20 messages/minute in a group

type Bi = { en: string; km: string };
type Item = {
  id: string;
  category: "food" | "drinks" | "desserts";
  name: Bi;
  description: Bi;
  priceUsd: number;
  image: string | null;
  spiceLevel: "none" | "mild" | "medium" | "hot";
  dietary: string[];
  serves: string;
  soldOut: boolean;
};

// Deterministic random numbers, so every run creates the same data.
let seed = 20261212;
const rand = () => {
  seed |= 0;
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
const pick = <T>(a: T[]) => a[Math.floor(rand() * a.length)];
const int = (min: number, max: number) => min + Math.floor(rand() * (max - min + 1));
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

const PROTEINS: Array<Bi & { tag?: string }> = [
  { en: "Chicken", km: "សាច់មាន់" },
  { en: "Beef", km: "សាច់គោ" },
  { en: "Pork", km: "សាច់ជ្រូក" },
  { en: "Fish", km: "ត្រី" },
  { en: "Shrimp", km: "បង្គា" },
  { en: "Tofu", km: "តៅហ៊ូ", tag: "Vegetarian" },
];
const STYLES: Array<Bi & { spice: Item["spiceLevel"] }> = [
  { en: "Lok Lak", km: "ឡុកឡាក់", spice: "mild" },
  { en: "Ginger Stir-fry", km: "ឆាខ្ញី", spice: "mild" },
  { en: "Amok", km: "អាម៉ុក", spice: "mild" },
  { en: "Fried Rice", km: "បាយឆា", spice: "none" },
  { en: "Red Curry", km: "ការីក្រហម", spice: "medium" },
  { en: "Noodle Soup", km: "គុយទាវ", spice: "none" },
  { en: "Lemongrass Stir-fry", km: "ឆាគ្រឿង", spice: "medium" },
  { en: "Sour Soup", km: "សម្លម្ជូរ", spice: "mild" },
  { en: "Grilled Skewers", km: "អាំងចង្កាក់", spice: "medium" },
  { en: "Spicy Salad", km: "ញាំ", spice: "hot" },
];
const DRINK_BASE: Bi[] = [
  { en: "Iced Coffee", km: "កាហ្វេទឹកកក" },
  { en: "Milk Tea", km: "តែទឹកដោះគោ" },
  { en: "Lemon Tea", km: "តែក្រូចឆ្មា" },
  { en: "Coconut Shake", km: "ក្រឡុកដូង" },
  { en: "Orange Juice", km: "ទឹកក្រូចច្របាច់" },
  { en: "Sugarcane Juice", km: "ទឹកអំពៅ" },
  { en: "Mango Smoothie", km: "ក្រឡុកស្វាយ" },
  { en: "Lime Soda", km: "សូដាក្រូចឆ្មា" },
  { en: "Matcha Latte", km: "ម៉ាចាឡាតេ" },
  { en: "Palm Juice", km: "ទឹកត្នោត" },
];
const DRINK_VARIANT: Bi[] = [
  { en: "Regular", km: "ធម្មតា" },
  { en: "Large", km: "ធំ" },
];
const DESSERTS: Bi[] = [
  { en: "Pumpkin Custard", km: "សង់ខ្យាល្ពៅ" },
  { en: "Banana in Coconut Milk", km: "ចេកខ្ទិះ" },
  { en: "Sticky Rice Cake", km: "នំអន្សម" },
  { en: "Sweet Bean Pudding", km: "បបរសណ្តែក" },
  { en: "Coconut Jelly", km: "ចាហួយដូង" },
  { en: "Mung Bean Sweet Soup", km: "បបរសណ្តែកបាយ" },
  { en: "Sesame Balls", km: "នំកងល្ង" },
  { en: "Taro Pudding", km: "បបរត្រាវ" },
  { en: "Fried Banana", km: "ចេកចៀន" },
  { en: "Rice Flour Dumplings", km: "នំបញ្ចុកផ្អែម" },
];
const DESSERT_VARIANT: Bi[] = [
  { en: "Classic", km: "បុរាណ" },
  { en: "with Ice Cream", km: "ជាមួយការ៉េម" },
];

function buildItems(): Array<Item & { plan: "ok" | "low" | "out" }> {
  const food: Item[] = [];
  for (const s of STYLES) for (const p of PROTEINS) {
    food.push({
      id: "",
      category: "food",
      name: { en: `${p.en} ${s.en}`, km: `${s.km}${p.km}` },
      description: {
        en: `Sample dish: ${s.en.toLowerCase()} with ${p.en.toLowerCase()}, served with jasmine rice.`,
        km: `មុខម្ហូបគំរូ៖ ${s.km}${p.km} ញ៉ាំជាមួយបាយស។`,
      },
      priceUsd: int(35, 95) / 10,
      image: null,
      spiceLevel: s.spice,
      dietary: p.tag ? [p.tag, "Sample"] : ["Sample"],
      serves: pick(["1 person", "1–2 people", "2 people (sharing plate)"]),
      soldOut: false,
    });
  }
  const drinks: Item[] = DRINK_BASE.flatMap((d) =>
    DRINK_VARIANT.map((v) => ({
      id: "",
      category: "drinks" as const,
      name: { en: `${d.en} (${v.en})`, km: `${d.km} (${v.km})` },
      description: { en: `Sample drink: ${d.en.toLowerCase()}.`, km: `ភេសជ្ជៈគំរូ៖ ${d.km}។` },
      priceUsd: (int(15, 35) + (v.en === "Large" ? 5 : 0)) / 10,
      image: null,
      spiceLevel: "none" as const,
      dietary: ["Sample"],
      serves: "1 glass",
      soldOut: false,
    }))
  );
  const desserts: Item[] = DESSERTS.flatMap((d) =>
    DESSERT_VARIANT.map((v) => ({
      id: "",
      category: "desserts" as const,
      name: { en: `${d.en} (${v.en})`, km: `${d.km} (${v.km})` },
      description: { en: `Sample dessert: ${d.en.toLowerCase()}.`, km: `បង្អែមគំរូ៖ ${d.km}។` },
      priceUsd: (int(15, 40) + (v.en.startsWith("with") ? 10 : 0)) / 10,
      image: null,
      spiceLevel: "none" as const,
      dietary: ["Sample", "Vegetarian"],
      serves: "1 person",
      soldOut: false,
    }))
  );
  const all = [...food, ...drinks, ...desserts]; // 60 + 20 + 20 = 100
  // Status mix: 55 OK, 30 Low, 15 Out of stock (shuffled).
  const plans = [
    ...Array(55).fill("ok"),
    ...Array(30).fill("low"),
    ...Array(15).fill("out"),
  ] as Array<"ok" | "low" | "out">;
  for (let i = plans.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [plans[i], plans[j]] = [plans[j], plans[i]];
  }
  return all.map((it, i) => ({
    ...it,
    id: `${PREFIX}${String(i + 1).padStart(3, "0")}`,
    soldOut: plans[i] === "out",
    plan: plans[i],
  }));
}

async function api<T>(path: string, init: RequestInit = {}): Promise<T> {
  const res = await fetch(BASE + path, {
    ...init,
    headers: { "Content-Type": "application/json", "x-admin-password": PW, ...(init.headers || {}) },
  });
  const body = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(`${path}: ${res.status} ${(body as { error?: string }).error ?? ""}`);
  return body as T;
}

async function main() {
  const health = await api<{ storage: { siteData: string } }>("/api/health");
  const branch = process.env.NEON_BRANCH || "?";
  console.log(`Server ${BASE} · storage ${health.storage.siteData} · Neon branch "${branch}"`);
  if (branch === "production" && !process.argv.includes("--allow-production")) {
    throw new Error('Refusing to seed the "production" branch. Run `neon checkout dev`, or pass --allow-production.');
  }

  const data = await api<{ info: unknown; items: Item[] }>("/api/site-data");
  const real = data.items.filter((it) => !it.id.startsWith(PREFIX));

  if (process.argv.includes("--remove")) {
    const samples = data.items.filter((it) => it.id.startsWith(PREFIX));
    await api("/api/admin/site-data", { method: "PUT", body: JSON.stringify({ ...data, items: real }) });
    for (const it of samples) await api(`/api/admin/stock/${it.id}`, { method: "DELETE" });
    console.log(`Removed ${samples.length} sample dishes and their stock.`);
    return;
  }

  const samples = buildItems();
  await api("/api/admin/site-data", {
    method: "PUT",
    body: JSON.stringify({ ...data, items: [...real, ...samples.map(({ plan: _p, ...it }) => it)] }),
  });
  console.log(`Menu: ${real.length} real + ${samples.length} sample dishes saved.`);

  if (process.argv.includes("--direct")) {
    // One INSERT for all stock rows; rows that already exist are kept. No Telegram alerts.
    const rows = samples.map((it) => {
      const threshold = pick([3, 5, 5, 8, 10]);
      const remaining =
        it.plan === "ok" ? int(threshold + 1, threshold + 30) : it.plan === "low" ? int(1, threshold) : 0;
      const f = initialFlags({ remaining, threshold });
      return [it.id, remaining, threshold, f.lowAlertSent, f.outAlertSent] as const;
    });
    const client = new pg.Client({ connectionString: process.env.DATABASE_URL });
    await client.connect();
    try {
      const values = rows
        .map((_, i) => `($${i * 5 + 1}, $${i * 5 + 2}, $${i * 5 + 3}, $${i * 5 + 4}, $${i * 5 + 5})`)
        .join(", ");
      const r = await client.query(
        `INSERT INTO stock (item_id, remaining, threshold, low_alert_sent, out_alert_sent)
         VALUES ${values} ON CONFLICT (item_id) DO NOTHING`,
        rows.flat()
      );
      const plans: Record<string, number> = {};
      for (const it of samples) plans[it.plan] = (plans[it.plan] ?? 0) + 1;
      console.log(
        `Stock: inserted ${r.rowCount} rows, kept ${rows.length - (r.rowCount ?? 0)} existing · plan ${JSON.stringify(plans)}`
      );
    } finally {
      await client.end();
    }
    return;
  }

  const tally = { ok: 0, low: 0, out: 0, alertsSent: 0, alertsFailed: 0 };
  for (const [i, it] of samples.entries()) {
    const threshold = pick([3, 5, 5, 8, 10]);
    // 1) Start tracking above the threshold (never alerts).
    const start = threshold + int(10, 40);
    await api(`/api/admin/stock/${it.id}`, {
      method: "POST",
      body: JSON.stringify({ remaining: start, threshold }),
    });
    // 2) Simulate the day's sales with a delta, like the −1 button.
    const target =
      it.plan === "ok" ? int(threshold + 1, threshold + 30) : it.plan === "low" ? int(1, threshold) : 0;
    const r = await api<{ stock: { remaining: number }; alert: { type: string; ok: boolean; error?: string } | null }>(
      `/api/admin/stock/${it.id}`,
      { method: "POST", body: JSON.stringify({ delta: target - start }) }
    );
    tally[it.plan]++;
    const note = r.alert ? (r.alert.ok ? `→ ${r.alert.type} alert sent` : `→ ${r.alert.type} alert FAILED: ${r.alert.error}`) : "";
    console.log(`${String(i + 1).padStart(3)} ${it.id} ${it.name.en.padEnd(38)} ${start} → ${r.stock.remaining} (≤${threshold}) ${note}`);
    if (r.alert) {
      if (r.alert.ok) tally.alertsSent++;
      else tally.alertsFailed++;
      await sleep(ALERT_GAP_MS);
    }
  }
  console.log(
    `\nDone: ${tally.ok} OK, ${tally.low} Low, ${tally.out} Out of stock · Telegram alerts sent ${tally.alertsSent}, failed ${tally.alertsFailed}`
  );
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});

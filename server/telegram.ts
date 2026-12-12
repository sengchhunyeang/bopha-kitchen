/**
 * Telegram Bot sender. The bot token only ever lives on the server
 * (TELEGRAM_BOT_TOKEN, TELEGRAM_CHAT_ID env vars), never in browser code.
 */
import type { AlertType } from "../src/utils/stock.js";

const API_BASE = (process.env.TELEGRAM_API_BASE || "https://api.telegram.org").replace(/\/+$/, "");

export function telegramConfigured(): boolean {
  return Boolean(process.env.TELEGRAM_BOT_TOKEN?.trim() && process.env.TELEGRAM_CHAT_ID?.trim());
}

export function escapeHtml(s: string): string {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

export function phnomPenhNow(date = new Date()): string {
  return new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Phnom_Penh",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(date);
}

export function buildAlertMessage(
  type: AlertType,
  p: { name: string; remaining: number; threshold: number },
  date = new Date()
): string {
  const title = type === "out" ? "🚨 <b>អស់ស្តុកហើយ</b>" : "⚠️ <b>ស្តុកជិតអស់</b>";
  return [
    title,
    `📦 ផលិតផល: ${escapeHtml(p.name)}`,
    `📉 នៅសល់: ${p.remaining}`,
    `🔔 កម្រិតជូនដំណឹង: ${p.threshold}`,
    `🕒 ${phnomPenhNow(date)}`,
  ].join("\n");
}

export function buildSummaryMessage(
  rows: Array<{ name: string; remaining: number; threshold: number; status: "low" | "out" }>,
  date = new Date(),
  tracked?: number
): string {
  const head = `📋 <b>សង្ខេបស្តុកប្រចាំថ្ងៃ</b>\n🕒 ${phnomPenhNow(date)}`;
  if (tracked === 0) {
    return `${head}\n\nℹ️ មិនទាន់មានផលិតផលណាតាមដានស្តុកទេ។ សូមបញ្ចូល «នៅសល់» ក្នុង Admin → ស្តុក`;
  }
  if (rows.length === 0) return `${head}\n\n✅ ផលិតផលទាំងអស់មានស្តុកគ្រប់គ្រាន់`;
  const out = rows.filter((r) => r.status === "out");
  const low = rows.filter((r) => r.status === "low");
  const line = (r: (typeof rows)[number]) =>
    `• ${escapeHtml(r.name)} — ${r.remaining} / ${r.threshold}`;
  const parts = [head];
  if (out.length) parts.push(`\n🚨 <b>អស់ស្តុក (${out.length})</b>\n${out.map(line).join("\n")}`);
  if (low.length) parts.push(`\n⚠️ <b>ជិតអស់ (${low.length})</b>\n${low.map(line).join("\n")}`);
  return parts.join("\n");
}

export type SendResult = { ok: true } | { ok: false; error: string };

/** Sends an HTML message. Never throws: returns { ok: false, error } instead. */
export async function sendTelegram(text: string): Promise<SendResult> {
  const token = process.env.TELEGRAM_BOT_TOKEN?.trim();
  const chatId = process.env.TELEGRAM_CHAT_ID?.trim();
  if (!token || !chatId) {
    return { ok: false, error: "Telegram is not set up (TELEGRAM_BOT_TOKEN / TELEGRAM_CHAT_ID)." };
  }
  try {
    const res = await fetch(`${API_BASE}/bot${token}/sendMessage`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ chat_id: chatId, text, parse_mode: "HTML" }),
      signal: AbortSignal.timeout(8000),
    });
    const body = (await res.json().catch(() => ({}))) as { ok?: boolean; description?: string };
    if (!res.ok || body.ok === false) {
      const error = `Telegram error ${res.status}: ${body.description || "unknown"}`;
      console.error("[telegram]", error);
      return { ok: false, error };
    }
    return { ok: true };
  } catch (err) {
    const error = err instanceof Error && err.name === "TimeoutError"
      ? "Telegram did not respond in time."
      : `Could not reach Telegram: ${err instanceof Error ? err.message : String(err)}`;
    console.error("[telegram]", error);
    return { ok: false, error };
  }
}

/** Sends a file (e.g. the .xlsx report) with an HTML caption. Never throws. */
export async function sendTelegramDocument(
  file: Buffer,
  filename: string,
  caption: string,
  mime = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
): Promise<SendResult> {
  const token = process.env.TELEGRAM_BOT_TOKEN?.trim();
  const chatId = process.env.TELEGRAM_CHAT_ID?.trim();
  if (!token || !chatId) {
    return { ok: false, error: "Telegram is not set up (TELEGRAM_BOT_TOKEN / TELEGRAM_CHAT_ID)." };
  }
  try {
    const form = new FormData();
    form.append("chat_id", chatId);
    form.append("caption", caption.slice(0, 1024));
    form.append("parse_mode", "HTML");
    form.append("document", new Blob([new Uint8Array(file)], { type: mime }), filename);
    const res = await fetch(`${API_BASE}/bot${token}/sendDocument`, {
      method: "POST",
      body: form,
      signal: AbortSignal.timeout(20000),
    });
    const body = (await res.json().catch(() => ({}))) as { ok?: boolean; description?: string };
    if (!res.ok || body.ok === false) {
      const error = `Telegram error ${res.status}: ${body.description || "unknown"}`;
      console.error("[telegram]", error);
      return { ok: false, error };
    }
    return { ok: true };
  } catch (err) {
    const error =
      err instanceof Error && err.name === "TimeoutError"
        ? "Telegram did not respond in time."
        : `Could not reach Telegram: ${err instanceof Error ? err.message : String(err)}`;
    console.error("[telegram]", error);
    return { ok: false, error };
  }
}

/**
 * Admin password.
 *
 * - Default: the ADMIN_PASSWORD env var.
 * - After "Change password" in the admin panel: a scrypt hash stored in the
 *   database (admin_settings.admin_password_hash), which replaces the env var.
 * - Forgot it? `npm run admin:reset-password` deletes the hash, so the
 *   ADMIN_PASSWORD env var works again.
 */
import crypto from "crypto";
import { getSetting, setSetting } from "./storage.js";

const KEY = "admin_password_hash";
export const MIN_PASSWORD_LENGTH = 6;

const sha256 = (s: string) => crypto.createHash("sha256").update(s).digest();

function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16);
  const hash = crypto.scryptSync(password, salt, 64);
  return `scrypt$${salt.toString("base64")}$${hash.toString("base64")}`;
}

function verifyHash(password: string, stored: string): boolean {
  const [scheme, saltB64, hashB64] = stored.split("$");
  if (scheme !== "scrypt" || !saltB64 || !hashB64) return false;
  const expected = Buffer.from(hashB64, "base64");
  const actual = crypto.scryptSync(password, Buffer.from(saltB64, "base64"), expected.length);
  return crypto.timingSafeEqual(actual, expected);
}

// scrypt is deliberately slow, so remember the last password that matched the
// current hash (as a SHA-256 digest only) to keep each admin request fast.
let cache: { stored: string; digest: Buffer } | null = null;

/** Where the active password comes from (for the admin UI). */
export async function passwordSource(): Promise<"database" | "env" | "none"> {
  if (await getSetting(KEY)) return "database";
  return (process.env.ADMIN_PASSWORD || "").trim() ? "env" : "none";
}

export async function checkAdminPassword(given: string): Promise<boolean> {
  if (!given) return false;
  const stored = await getSetting(KEY);
  if (stored) {
    const digest = sha256(given);
    if (cache && cache.stored === stored && crypto.timingSafeEqual(cache.digest, digest)) return true;
    const ok = verifyHash(given, stored);
    if (ok) cache = { stored, digest };
    return ok;
  }
  const envPw = (process.env.ADMIN_PASSWORD || "").trim();
  if (!envPw) return false;
  return crypto.timingSafeEqual(sha256(given), sha256(envPw));
}

export async function changeAdminPassword(newPassword: string): Promise<void> {
  const stored = hashPassword(newPassword);
  await setSetting(KEY, stored);
  cache = { stored, digest: sha256(newPassword) };
}

export async function resetAdminPassword(): Promise<void> {
  await setSetting(KEY, null);
  cache = null;
}

/**
 * Stock status + low-stock alert rules. Pure functions, shared by the server
 * (which decides and sends alerts) and the admin UI (which shows the badges).
 */

export type StockStatus = "ok" | "low" | "out";
export type AlertType = "low" | "out";

export interface StockLevel {
  remaining: number;
  threshold: number;
}

export interface StockState extends StockLevel {
  lowAlertSent: boolean;
  outAlertSent: boolean;
}

/** > threshold → ok · 0 < remaining ≤ threshold → low · 0 → out */
export function getStockStatus({ remaining, threshold }: StockLevel): StockStatus {
  if (remaining <= 0) return "out";
  if (remaining <= threshold) return "low";
  return "ok";
}

export const STOCK_STATUS_LABEL: Record<StockStatus, string> = {
  ok: "គ្រប់គ្រាន់",
  low: "ជិតអស់",
  out: "អស់ស្តុក",
};

/** Flags for a product that starts being tracked: nothing is "new", so no alert. */
export function initialFlags(level: StockLevel): Pick<StockState, "lowAlertSent" | "outAlertSent"> {
  const status = getStockStatus(level);
  return { lowAlertSent: status !== "ok", outAlertSent: status === "out" };
}

/**
 * Decides whether a stock change should trigger a Telegram alert, and returns
 * the flags to store afterwards.
 *
 * - Low alert: only when stock CROSSES from above the threshold to at/below it
 *   (and is still > 0), once, until restocked above the threshold.
 * - Out alert: once when stock reaches 0. (Dropping straight past the
 *   threshold to 0 sends only the out-of-stock alert.)
 * - Restock above the threshold resets both flags; any stock > 0 resets the
 *   out-of-stock flag so a later sell-out alerts again.
 */
export function decideAlert(
  prev: StockState,
  next: StockLevel
): { alert: AlertType | null; lowAlertSent: boolean; outAlertSent: boolean } {
  let { lowAlertSent, outAlertSent } = prev;
  const status = getStockStatus(next);

  if (status === "ok") {
    return { alert: null, lowAlertSent: false, outAlertSent: false };
  }

  if (status === "out") {
    if (outAlertSent) return { alert: null, lowAlertSent: true, outAlertSent: true };
    return { alert: "out", lowAlertSent: true, outAlertSent: true };
  }

  // status === "low"
  outAlertSent = false;
  const wasAbove = getStockStatus(prev) === "ok";
  if (wasAbove && !lowAlertSent) {
    return { alert: "low", lowAlertSent: true, outAlertSent };
  }
  return { alert: null, lowAlertSent, outAlertSent };
}

/** Clamps to a whole number ≥ 0 (stock can never go negative). */
export function clampStock(n: number): number {
  return Math.max(0, Math.round(n));
}

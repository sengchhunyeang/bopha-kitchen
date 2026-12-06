import { MENU_ITEMS, RESTAURANT_INFO } from "./menu.js";
import type { MenuItem } from "../utils/order";

export type RestaurantInfo = typeof RESTAURANT_INFO;
export interface SiteData {
  info: RestaurantInfo;
  items: MenuItem[];
}

/**
 * Copies server data into the shared MENU_ITEMS / RESTAURANT_INFO objects
 * in place, so every component that imports them sees the admin's edits.
 */
export function applySiteData(data: SiteData) {
  for (const key of Object.keys(RESTAURANT_INFO)) {
    delete (RESTAURANT_INFO as Record<string, unknown>)[key];
  }
  Object.assign(RESTAURANT_INFO, data.info);
  (MENU_ITEMS as unknown[]).splice(0, MENU_ITEMS.length, ...data.items);
}

export async function loadSiteData(): Promise<void> {
  try {
    const res = await fetch("/api/site-data", { cache: "no-store" });
    if (!res.ok) return;
    const data = (await res.json()) as SiteData;
    if (data && data.info && Array.isArray(data.items)) applySiteData(data);
  } catch {
    // Offline or server unavailable: keep the built-in defaults from menu.js
  }
}

export function getCurrentSiteData(): SiteData {
  return structuredClone({
    info: RESTAURANT_INFO,
    items: MENU_ITEMS as MenuItem[],
  });
}

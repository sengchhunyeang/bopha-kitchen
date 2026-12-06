import { MENU_ITEMS, RESTAURANT_INFO } from "../data/menu.js";

export type CategoryId = "all" | "food" | "drinks" | "desserts";

export interface MenuItem {
  id: string;
  category: "food" | "drinks" | "desserts";
  name: { en: string; km: string };
  description: { en: string; km: string };
  priceUsd: number;
  priceKhr?: number;
  image: string | null;
  svgKey?: string;
  spiceLevel: "none" | "mild" | "medium" | "hot";
  dietary: string[];
  serves: string;
  soldOut: boolean;
}

export interface CartEntry {
  id: string;
  quantity: number;
}

export interface CheckoutForm {
  name: string;
  phone: string;
  orderType: "delivery" | "pickup";
  address: string;
  notes: string;
}

export interface CheckoutErrors {
  name?: string;
  phone?: string;
  address?: string;
}

export const CART_STORAGE_KEY = "bopha_kitchen_cart_v1";

export function getItemKhr(
  item: Pick<MenuItem, "priceUsd" | "priceKhr">,
  rate: number = RESTAURANT_INFO.khrRate
): number {
  if (typeof item.priceKhr === "number") return item.priceKhr;
  return Math.round((item.priceUsd * rate) / 100) * 100;
}

export function formatUsd(amount: number): string {
  return `$${amount.toFixed(2)}`;
}

export function formatKhr(amount: number): string {
  return `${Math.round(amount).toLocaleString("en-US")} ៛`;
}

export function filterMenuItems(
  items: MenuItem[],
  category: CategoryId,
  searchQuery: string
): MenuItem[] {
  const q = searchQuery.trim().toLowerCase();
  return items.filter((item) => {
    const matchesCategory = category === "all" || item.category === category;
    if (!matchesCategory) return false;
    if (!q) return true;
    const haystack = [
      item.name.en,
      item.name.km,
      item.description.en,
      item.description.km,
      item.spiceLevel,
      ...item.dietary,
    ]
      .join(" ")
      .toLowerCase();
    return haystack.includes(q);
  });
}

export function addToCart(
  cart: CartEntry[],
  itemId: string,
  items: MenuItem[] = MENU_ITEMS as MenuItem[]
): CartEntry[] {
  const target = items.find((i) => i.id === itemId);
  if (!target || target.soldOut) return cart;

  const existing = cart.find((c) => c.id === itemId);
  if (existing) {
    return cart.map((c) =>
      c.id === itemId ? { ...c, quantity: c.quantity + 1 } : c
    );
  }
  return [...cart, { id: itemId, quantity: 1 }];
}

export function updateCartQuantity(
  cart: CartEntry[],
  itemId: string,
  delta: number
): CartEntry[] {
  return cart
    .map((entry) =>
      entry.id === itemId
        ? { ...entry, quantity: entry.quantity + delta }
        : entry
    )
    .filter((entry) => entry.quantity > 0);
}

export function removeFromCart(cart: CartEntry[], itemId: string): CartEntry[] {
  return cart.filter((entry) => entry.id !== itemId);
}

export function calculateCartTotals(
  cart: CartEntry[],
  items: MenuItem[] = MENU_ITEMS as MenuItem[],
  khrRate: number = RESTAURANT_INFO.khrRate
): {
  totalItems: number;
  totalUsd: number;
  totalKhr: number;
  lineItems: Array<{ item: MenuItem; quantity: number; lineUsd: number; lineKhr: number }>;
} {
  let totalItems = 0;
  let totalUsd = 0;
  let totalKhr = 0;
  const lineItems: Array<{
    item: MenuItem;
    quantity: number;
    lineUsd: number;
    lineKhr: number;
  }> = [];

  for (const entry of cart) {
    if (entry.quantity <= 0) continue;
    const item = items.find((i) => i.id === entry.id);
    if (!item || item.soldOut) continue;
    const lineUsd = Number((item.priceUsd * entry.quantity).toFixed(2));
    const unitKhr = getItemKhr(item, khrRate);
    const lineKhr = unitKhr * entry.quantity;
    totalItems += entry.quantity;
    totalUsd = Number((totalUsd + lineUsd).toFixed(2));
    totalKhr += lineKhr;
    lineItems.push({ item, quantity: entry.quantity, lineUsd, lineKhr });
  }

  return { totalItems, totalUsd, totalKhr, lineItems };
}

export function validateCheckoutForm(form: CheckoutForm): CheckoutErrors {
  const errors: CheckoutErrors = {};
  if (!form.name.trim()) {
    errors.name = "name";
  }
  if (!form.phone.trim() || form.phone.replace(/\D/g, "").length < 6) {
    errors.phone = "phone";
  }
  if (form.orderType === "delivery" && !form.address.trim()) {
    errors.address = "address";
  }
  return errors;
}

export function buildOrderMessage(
  form: CheckoutForm,
  cart: CartEntry[],
  lang: "en" | "km",
  items: MenuItem[] = MENU_ITEMS as MenuItem[],
  khrRate: number = RESTAURANT_INFO.khrRate
): string {
  const { totalUsd, totalKhr, lineItems } = calculateCartTotals(
    cart,
    items,
    khrRate
  );
  const restaurantName = RESTAURANT_INFO.name[lang];
  const orderLines = lineItems.map(
    ({ item, quantity, lineUsd }) =>
      `• ${quantity}x ${item.name[lang]} — ${formatUsd(lineUsd)}`
  );

  const lines = [
    `${restaurantName} — New Order`,
    `--------------------`,
    ...orderLines,
    `--------------------`,
    `Total: ${formatUsd(totalUsd)} (${formatKhr(totalKhr)})`,
    ``,
    `Customer: ${form.name.trim()}`,
    `Phone: ${form.phone.trim()}`,
    `Type: ${form.orderType === "delivery" ? "Delivery" : "Pickup"}`,
  ];

  if (form.orderType === "delivery" && form.address.trim()) {
    lines.push(`Address: ${form.address.trim()}`);
  }
  if (form.notes.trim()) {
    lines.push(`Notes: ${form.notes.trim()}`);
  }

  return lines.join("\n");
}

export function buildTelegramUrl(
  message: string,
  handle: string = RESTAURANT_INFO.telegramHandle
): string {
  const cleanHandle = handle.replace(/^@/, "").trim();
  const encoded = encodeURIComponent(message);
  return `https://t.me/${cleanHandle}?text=${encoded}`;
}

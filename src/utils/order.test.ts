import test from "node:test";
import assert from "node:assert/strict";
import { MENU_ITEMS } from "../data/menu.js";
import {
  addToCart,
  buildOrderMessage,
  buildTelegramUrl,
  calculateCartTotals,
  filterMenuItems,
  formatKhr,
  formatUsd,
  removeFromCart,
  updateCartQuantity,
  validateCheckoutForm,
  type MenuItem,
} from "./order";

const items = MENU_ITEMS as MenuItem[];

test("filterMenuItems filters by category and bilingual search query", () => {
  assert.equal(filterMenuItems(items, "all", "").length, 8);
  assert.equal(filterMenuItems(items, "food", "").length, 4);
  assert.equal(filterMenuItems(items, "drinks", "").length, 2);
  assert.equal(filterMenuItems(items, "desserts", "").length, 2);

  const amokResults = filterMenuItems(items, "all", "amok");
  assert.equal(amokResults.length, 1);
  assert.equal(amokResults[0].id, "fish-amok");

  const khmerSearch = filterMenuItems(items, "all", "កាហ្វេ");
  assert.equal(khmerSearch.length, 1);
  assert.equal(khmerSearch[0].id, "khmer-iced-coffee");
});

test("addToCart ignores sold-out items and increments available items", () => {
  let cart = addToCart([], "pandan-palm-custard", items);
  assert.equal(cart.length, 0);

  cart = addToCart(cart, "fish-amok", items);
  cart = addToCart(cart, "fish-amok", items);
  cart = addToCart(cart, "khmer-iced-coffee", items);

  assert.equal(cart.length, 2);
  assert.equal(cart[0].quantity, 2);

  const totals = calculateCartTotals(cart, items, 4100);
  assert.equal(totals.totalItems, 3);
  assert.equal(totals.totalUsd, 17.75);
  // fish-amok: 7.50 * 4100 = 30,750 -> rounded to nearest 100 = 30,800 * 2 = 61,600
  // khmer-iced-coffee: 2.75 * 4100 = 11,275 -> rounded to nearest 100 = 11,300
  assert.equal(totals.totalKhr, 72900);
});

test("updateCartQuantity and removeFromCart update state accurately", () => {
  let cart = addToCart([], "fish-amok", items);
  cart = updateCartQuantity(cart, "fish-amok", 2);
  assert.equal(cart[0].quantity, 3);

  cart = updateCartQuantity(cart, "fish-amok", -3);
  assert.equal(cart.length, 0);

  cart = addToCart([], "kampot-lok-lak", items);
  cart = removeFromCart(cart, "kampot-lok-lak");
  assert.equal(cart.length, 0);
});

test("validateCheckoutForm requires name, phone, and address only for delivery", () => {
  const emptyErrors = validateCheckoutForm({
    name: "",
    phone: "123",
    orderType: "delivery",
    address: "",
    notes: "",
  });
  assert.equal(emptyErrors.name, "name");
  assert.equal(emptyErrors.phone, "phone");
  assert.equal(emptyErrors.address, "address");

  const pickupValid = validateCheckoutForm({
    name: "Sokha",
    phone: "012 845 920",
    orderType: "pickup",
    address: "",
    notes: "No ice",
  });
  assert.deepEqual(pickupValid, {});
});

test("buildOrderMessage and buildTelegramUrl format prefilled Telegram link", () => {
  const cart = addToCart([], "fish-amok", items);
  const message = buildOrderMessage(
    {
      name: "Dara",
      phone: "012845920",
      orderType: "delivery",
      address: "St 240, Phnom Penh",
      notes: "Less spicy",
    },
    cart,
    "en",
    items,
    4100
  );

  assert.match(message, /Bopha Kitchen/);
  assert.match(message, /1x Steamed Fish Amok/);
  assert.match(message, /\$7\.50/);
  assert.match(message, /St 240, Phnom Penh/);

  const url = buildTelegramUrl(message, "@bophakitchen");
  assert.ok(url.startsWith("https://t.me/bophakitchen?text="));
  assert.ok(url.includes(encodeURIComponent("Steamed Fish Amok")));
  assert.equal(formatUsd(7.5), "$7.50");
  assert.equal(formatKhr(30800), "30,800 ៛");
});

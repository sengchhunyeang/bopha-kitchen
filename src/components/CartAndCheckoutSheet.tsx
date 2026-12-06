import { useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import {
  AlertCircle,
  ArrowLeft,
  Check,
  Copy,
  Minus,
  Plus,
  Send,
  ShoppingBag,
  Trash2,
  X,
} from "lucide-react";
import { RESTAURANT_INFO } from "../data/menu.js";
import { TRANSLATIONS, type Language } from "../data/translations";
import {
  buildOrderMessage,
  buildTelegramUrl,
  calculateCartTotals,
  formatKhr,
  formatUsd,
  validateCheckoutForm,
  type CartEntry,
  type CheckoutErrors,
  type CheckoutForm,
} from "../utils/order";
import { DishVisual } from "./DishVisual";

interface CartAndCheckoutSheetProps {
  isOpen: boolean;
  onClose: () => void;
  lang: Language;
  cart: CartEntry[];
  onUpdateQty: (id: string, delta: number) => void;
  onRemoveItem: (id: string) => void;
  onClearCart: () => void;
  onBrowseMenu: () => void;
}

type SheetStep = "cart" | "checkout" | "send";

export function CartAndCheckoutSheet({
  isOpen,
  onClose,
  lang,
  cart,
  onUpdateQty,
  onRemoveItem,
  onClearCart,
  onBrowseMenu,
}: CartAndCheckoutSheetProps) {
  const t = TRANSLATIONS[lang];
  const [step, setStep] = useState<SheetStep>("cart");
  const [form, setForm] = useState<CheckoutForm>({
    name: "",
    phone: "",
    orderType: "delivery",
    address: "",
    notes: "",
  });
  const [errors, setErrors] = useState<CheckoutErrors>({});
  const [copied, setCopied] = useState(false);

  const { totalItems, totalUsd, totalKhr, lineItems } = calculateCartTotals(cart);

  const orderMessage = buildOrderMessage(form, cart, lang);
  const telegramUrl = buildTelegramUrl(orderMessage, RESTAURANT_INFO.telegramHandle);

  function handleClose() {
    setStep("cart");
    setErrors({});
    onClose();
  }

  function handleSubmitCheckout(e: React.FormEvent) {
    e.preventDefault();
    const validation = validateCheckoutForm(form);
    if (Object.keys(validation).length > 0) {
      setErrors(validation);
      return;
    }
    setErrors({});
    setStep("send");
  }

  async function handleCopyMessage() {
    try {
      await navigator.clipboard.writeText(orderMessage);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard may be blocked in some contexts; Telegram link remains primary
    }
  }

  function handleStartNewOrder() {
    onClearCart();
    setForm({
      name: "",
      phone: "",
      orderType: "delivery",
      address: "",
      notes: "",
    });
    setStep("cart");
    onClose();
    onBrowseMenu();
  }

  return (
    <AnimatePresence>
      {isOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-stretch sm:justify-end"
          role="dialog"
          aria-modal="true"
          aria-label={
            step === "cart"
              ? t.cart.title
              : step === "checkout"
              ? t.checkout.title
              : t.sendOrder.title
          }
        >
          {/* Backdrop */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
            onClick={handleClose}
            className="fixed inset-0 bg-black/50 backdrop-blur-[2px]"
          />

          {/* Slide-up panel (mobile) / Slide-over drawer (desktop) */}
          <motion.div
            initial={{ y: 40, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 40, opacity: 0 }}
            transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
            className="relative z-10 w-full sm:max-w-md bg-[#F7F8F6] rounded-t-3xl sm:rounded-none sm:rounded-l-3xl shadow-2xl flex flex-col max-h-[90vh] sm:max-h-full sm:h-full overflow-hidden"
          >
            {/* Mobile drag handle */}
            <div className="sm:hidden pt-3 pb-1 flex justify-center shrink-0">
              <div className="w-10 h-1.5 rounded-full bg-[#CFD6CE]" aria-hidden="true" />
            </div>

            {/* Panel Header */}
            <div className="px-5 py-3.5 bg-white border-b border-[#E3E7E2] flex items-center justify-between gap-3 shrink-0">
              <div className="flex items-center gap-2">
                {step !== "cart" && (
                  <button
                    type="button"
                    onClick={() => setStep(step === "send" ? "checkout" : "cart")}
                    aria-label={
                      step === "send" ? t.sendOrder.editDetails : t.checkout.backToCart
                    }
                    className="min-h-[44px] min-w-[44px] -ml-2 flex items-center justify-center rounded-xl text-[#161B18] hover:bg-[#F1F3EF]"
                  >
                    <ArrowLeft className="w-5 h-5" aria-hidden="true" />
                  </button>
                )}
                <h2 className="font-display text-lg font-semibold text-[#161B18]">
                  {step === "cart"
                    ? t.cart.title
                    : step === "checkout"
                    ? t.checkout.title
                    : t.sendOrder.title}
                </h2>
              </div>

              <button
                type="button"
                onClick={handleClose}
                aria-label="Close"
                className="min-h-[44px] min-w-[44px] -mr-2 flex items-center justify-center rounded-xl text-[#526058] hover:text-[#161B18] hover:bg-[#F1F3EF]"
              >
                <X className="w-5 h-5" aria-hidden="true" />
              </button>
            </div>

            {/* Step 1: Cart */}
            {step === "cart" && (
              <>
                <div className="flex-1 overflow-y-auto p-5 space-y-3">
                  {lineItems.length === 0 ? (
                    <div className="bg-white border border-[#E3E7E2] rounded-2xl p-8 text-center my-4">
                      <ShoppingBag
                        className="w-10 h-10 text-[#94A198] mx-auto mb-3"
                        aria-hidden="true"
                      />
                      <h3 className="text-base font-semibold text-[#161B18]">
                        {t.cart.emptyTitle}
                      </h3>
                      <p className="text-sm text-[#526058] mt-1">
                        {t.cart.emptyBody}
                      </p>
                      <button
                        type="button"
                        onClick={() => {
                          handleClose();
                          onBrowseMenu();
                        }}
                        className="mt-5 min-h-[44px] px-5 rounded-xl bg-[#133A2C] text-white text-sm font-semibold hover:bg-[#0F2F23]"
                      >
                        {t.cart.browseMenu}
                      </button>
                    </div>
                  ) : (
                    lineItems.map(({ item, quantity, lineUsd, lineKhr }) => (
                      <div
                        key={item.id}
                        className="bg-white border border-[#E3E7E2] rounded-2xl p-3.5 flex items-center gap-3"
                      >
                        <DishVisual
                          item={item}
                          lang={lang}
                          className="w-16 h-16 rounded-xl shrink-0"
                        />
                        <div className="flex-1 min-w-0">
                          <h3 className="text-sm font-semibold text-[#161B18] truncate">
                            {item.name[lang]}
                          </h3>
                          <p className="text-sm font-bold text-[#133A2C] tabular-nums mt-0.5">
                            {formatUsd(lineUsd)}
                            <span className="text-xs font-normal text-[#526058] ml-1.5">
                              ({formatKhr(lineKhr)})
                            </span>
                          </p>

                          <div className="mt-2 flex items-center justify-between gap-2">
                            <div className="flex items-center gap-1 bg-[#F1F3EF] rounded-lg p-0.5">
                              <button
                                type="button"
                                onClick={() => onUpdateQty(item.id, -1)}
                                aria-label={`Decrease ${item.name[lang]}`}
                                className="min-h-[36px] min-w-[36px] rounded-md bg-white text-[#161B18] flex items-center justify-center hover:bg-[#E3E7E2]"
                              >
                                <Minus className="w-3.5 h-3.5" aria-hidden="true" />
                              </button>
                              <span className="min-w-[26px] text-center text-sm font-bold tabular-nums">
                                {quantity}
                              </span>
                              <button
                                type="button"
                                onClick={() => onUpdateQty(item.id, 1)}
                                aria-label={`Increase ${item.name[lang]}`}
                                className="min-h-[36px] min-w-[36px] rounded-md bg-[#133A2C] text-white flex items-center justify-center hover:bg-[#0F2F23]"
                              >
                                <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                              </button>
                            </div>

                            <button
                              type="button"
                              onClick={() => onRemoveItem(item.id)}
                              aria-label={`${t.cart.remove} ${item.name[lang]}`}
                              className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg text-[#68736C] hover:text-[#B91C1C] hover:bg-[#FEF2F2]"
                            >
                              <Trash2 className="w-4 h-4" aria-hidden="true" />
                            </button>
                          </div>
                        </div>
                      </div>
                    ))
                  )}
                </div>

                {lineItems.length > 0 && (
                  <div className="p-5 bg-white border-t border-[#E3E7E2] shrink-0 space-y-3">
                    <div className="flex items-baseline justify-between">
                      <span className="text-sm font-medium text-[#526058]">
                        {t.cart.subtotal} ({totalItems}{" "}
                        {totalItems === 1 ? t.cart.itemCount : t.cart.itemsCount})
                      </span>
                      <div className="text-right">
                        <p className="text-lg font-bold text-[#161B18] tabular-nums">
                          {formatUsd(totalUsd)}
                        </p>
                        <p className="text-xs text-[#526058] tabular-nums">
                          {formatKhr(totalKhr)}
                        </p>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => setStep("checkout")}
                      className="w-full min-h-[48px] rounded-xl bg-[#133A2C] text-white font-semibold text-base hover:bg-[#0F2F23] active:scale-[0.98] transition-all"
                    >
                      {t.cart.checkout}
                    </button>
                  </div>
                )}
              </>
            )}

            {/* Step 2: Checkout Form */}
            {step === "checkout" && (
              <form
                onSubmit={handleSubmitCheckout}
                noValidate
                className="flex-1 flex flex-col overflow-hidden"
              >
                <div className="flex-1 overflow-y-auto p-5 space-y-4">
                  {/* Delivery or Pickup Toggle */}
                  <div>
                    <p className="text-sm font-medium text-[#161B18] mb-2">
                      {t.checkout.orderType}
                    </p>
                    <div className="grid grid-cols-2 gap-1.5 p-1 bg-[#EAECE8] rounded-xl">
                      {(["delivery", "pickup"] as const).map((type) => {
                        const active = form.orderType === type;
                        return (
                          <button
                            key={type}
                            type="button"
                            aria-pressed={active}
                            onClick={() => {
                              setForm((prev) => ({ ...prev, orderType: type }));
                              setErrors((prev) => ({ ...prev, address: undefined }));
                            }}
                            className={`min-h-[44px] rounded-lg text-sm font-semibold transition-colors ${
                              active
                                ? "bg-[#133A2C] text-white"
                                : "text-[#526058] hover:text-[#161B18]"
                            }`}
                          >
                            {t.checkout[type]}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Customer Name */}
                  <div>
                    <label
                      htmlFor="checkout-name"
                      className="block text-sm font-medium text-[#161B18] mb-1.5"
                    >
                      {t.checkout.nameLabel}
                    </label>
                    <input
                      id="checkout-name"
                      type="text"
                      value={form.name}
                      onChange={(e) =>
                        setForm((prev) => ({ ...prev, name: e.target.value }))
                      }
                      placeholder={t.checkout.namePlaceholder}
                      className="w-full min-h-[44px] px-3.5 rounded-xl bg-white border border-[#DCE1DA] text-sm text-[#161B18] focus:outline-none focus:border-[#133A2C]"
                    />
                    {errors.name && (
                      <p className="mt-1.5 text-xs font-medium text-[#B91C1C] flex items-center gap-1">
                        <AlertCircle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                        <span>{t.checkout.errors.name}</span>
                      </p>
                    )}
                  </div>

                  {/* Phone */}
                  <div>
                    <label
                      htmlFor="checkout-phone"
                      className="block text-sm font-medium text-[#161B18] mb-1.5"
                    >
                      {t.checkout.phoneLabel}
                    </label>
                    <input
                      id="checkout-phone"
                      type="tel"
                      value={form.phone}
                      onChange={(e) =>
                        setForm((prev) => ({ ...prev, phone: e.target.value }))
                      }
                      placeholder={t.checkout.phonePlaceholder}
                      className="w-full min-h-[44px] px-3.5 rounded-xl bg-white border border-[#DCE1DA] text-sm text-[#161B18] focus:outline-none focus:border-[#133A2C]"
                    />
                    {errors.phone && (
                      <p className="mt-1.5 text-xs font-medium text-[#B91C1C] flex items-center gap-1">
                        <AlertCircle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                        <span>{t.checkout.errors.phone}</span>
                      </p>
                    )}
                  </div>

                  {/* Address (if Delivery) or Pickup Notice */}
                  {form.orderType === "delivery" ? (
                    <div>
                      <label
                        htmlFor="checkout-address"
                        className="block text-sm font-medium text-[#161B18] mb-1.5"
                      >
                        {t.checkout.addressLabel}
                      </label>
                      <input
                        id="checkout-address"
                        type="text"
                        value={form.address}
                        onChange={(e) =>
                          setForm((prev) => ({ ...prev, address: e.target.value }))
                        }
                        placeholder={t.checkout.addressPlaceholder}
                        className="w-full min-h-[44px] px-3.5 rounded-xl bg-white border border-[#DCE1DA] text-sm text-[#161B18] focus:outline-none focus:border-[#133A2C]"
                      />
                      {errors.address && (
                        <p className="mt-1.5 text-xs font-medium text-[#B91C1C] flex items-center gap-1">
                          <AlertCircle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                          <span>{t.checkout.errors.address}</span>
                        </p>
                      )}
                    </div>
                  ) : (
                    <div className="bg-white border border-[#E3E7E2] rounded-xl p-3.5 text-sm text-[#526058]">
                      {t.checkout.pickupNote}
                    </div>
                  )}

                  {/* Kitchen Notes */}
                  <div>
                    <label
                      htmlFor="checkout-notes"
                      className="block text-sm font-medium text-[#161B18] mb-1.5"
                    >
                      {t.checkout.notesLabel}
                    </label>
                    <textarea
                      id="checkout-notes"
                      rows={2}
                      value={form.notes}
                      onChange={(e) =>
                        setForm((prev) => ({ ...prev, notes: e.target.value }))
                      }
                      placeholder={t.checkout.notesPlaceholder}
                      className="w-full p-3.5 rounded-xl bg-white border border-[#DCE1DA] text-sm text-[#161B18] focus:outline-none focus:border-[#133A2C]"
                    />
                  </div>

                  {/* Summary Preview */}
                  <div className="bg-white border border-[#E3E7E2] rounded-2xl p-4 space-y-2">
                    <p className="text-xs font-semibold text-[#526058]">
                      {t.checkout.summaryHeading}
                    </p>
                    {lineItems.map(({ item, quantity, lineUsd }) => (
                      <div
                        key={item.id}
                        className="flex justify-between text-sm text-[#161B18]"
                      >
                        <span className="truncate pr-3">
                          {quantity}x {item.name[lang]}
                        </span>
                        <span className="tabular-nums font-medium shrink-0">
                          {formatUsd(lineUsd)}
                        </span>
                      </div>
                    ))}
                    <div className="pt-2 border-t border-[#EFF2EE] flex justify-between items-baseline font-bold text-[#133A2C]">
                      <span>{t.cart.subtotal}</span>
                      <span className="tabular-nums">
                        {formatUsd(totalUsd)} · {formatKhr(totalKhr)}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="p-5 bg-white border-t border-[#E3E7E2] shrink-0">
                  <button
                    type="submit"
                    className="w-full min-h-[48px] rounded-xl bg-[#133A2C] text-white font-semibold text-base hover:bg-[#0F2F23] active:scale-[0.98] transition-all"
                  >
                    {t.checkout.placeOrder}
                  </button>
                </div>
              </form>
            )}

            {/* Step 3: Send Order via Telegram */}
            {step === "send" && (
              <div className="flex-1 flex flex-col overflow-hidden">
                <div className="flex-1 overflow-y-auto p-5 space-y-4">
                  <p className="text-sm text-[#526058] leading-relaxed">
                    {t.sendOrder.subtitle}
                  </p>

                  <div className="bg-white border border-[#E3E7E2] rounded-2xl p-4">
                    <p className="text-xs font-semibold text-[#526058] mb-2">
                      {t.sendOrder.previewLabel}
                    </p>
                    <pre
                      data-testid="order-message-preview"
                      className="text-sm text-[#161B18] whitespace-pre-wrap font-sans leading-relaxed"
                    >
                      {orderMessage}
                    </pre>
                  </div>
                </div>

                <div className="p-5 bg-white border-t border-[#E3E7E2] shrink-0 space-y-2.5">
                  <a
                    href={telegramUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    data-testid="telegram-order-link"
                    className="w-full min-h-[48px] rounded-xl bg-[#133A2C] text-white font-semibold text-base flex items-center justify-center gap-2 hover:bg-[#0F2F23] active:scale-[0.98] transition-all"
                  >
                    <Send className="w-4 h-4 text-[#F3C669]" aria-hidden="true" />
                    <span>{t.sendOrder.sendTelegram}</span>
                  </a>

                  <div className="grid grid-cols-2 gap-2.5">
                    <button
                      type="button"
                      onClick={handleCopyMessage}
                      className="min-h-[44px] px-3 rounded-xl bg-[#F1F3EF] text-[#161B18] text-sm font-medium flex items-center justify-center gap-1.5 hover:bg-[#E3E7E2]"
                    >
                      {copied ? (
                        <Check className="w-4 h-4 text-[#133A2C]" aria-hidden="true" />
                      ) : (
                        <Copy className="w-4 h-4" aria-hidden="true" />
                      )}
                      <span>{copied ? t.sendOrder.copied : t.sendOrder.copyMessage}</span>
                    </button>

                    <button
                      type="button"
                      onClick={handleStartNewOrder}
                      className="min-h-[44px] px-3 rounded-xl border border-[#DCE1DA] text-[#526058] text-sm font-medium hover:text-[#161B18] hover:border-[#133A2C]"
                    >
                      {t.sendOrder.startNew}
                    </button>
                  </div>
                </div>
              </div>
            )}
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}

import { Minus, Plus, Search, Sparkles, X } from "lucide-react";
import { MENU_ITEMS } from "../data/menu.js";
import { TRANSLATIONS, type Language } from "../data/translations";
import {
  filterMenuItems,
  formatKhr,
  formatUsd,
  getItemKhr,
  type CartEntry,
  type CategoryId,
  type MenuItem,
} from "../utils/order";
import { DishVisual } from "./DishVisual";

interface MenuViewProps {
  lang: Language;
  category: CategoryId;
  onCategoryChange: (cat: CategoryId) => void;
  searchQuery: string;
  onSearchChange: (q: string) => void;
  cart: CartEntry[];
  onAddItem: (id: string) => void;
  onUpdateQty: (id: string, delta: number) => void;
  onOpenAi: () => void;
}

const CATEGORIES: CategoryId[] = ["all", "food", "drinks", "desserts"];

export function MenuView({
  lang,
  category,
  onCategoryChange,
  searchQuery,
  onSearchChange,
  cart,
  onAddItem,
  onUpdateQty,
  onOpenAi,
}: MenuViewProps) {
  const t = TRANSLATIONS[lang];
  const filtered = filterMenuItems(
    MENU_ITEMS as MenuItem[],
    category,
    searchQuery
  );

  return (
    <section className="max-w-6xl mx-auto px-4 sm:px-6 pt-6 pb-12">
      {/* Header Row */}
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-semibold text-[#161B18]">
            {t.menu.title}
          </h1>
          <p className="text-sm text-[#526058] mt-1">{t.menu.subtitle}</p>
        </div>

        <button
          type="button"
          onClick={onOpenAi}
          className="min-h-[44px] px-4 rounded-xl bg-white border border-[#DCE1DA] text-[#133A2C] text-sm font-semibold inline-flex items-center gap-2 hover:border-[#133A2C] active:scale-[0.98] transition-all whitespace-nowrap shrink-0 self-start sm:self-auto"
        >
          <Sparkles className="w-4 h-4 text-[#B45309]" aria-hidden="true" />
          <span>{t.ai.button}</span>
        </button>
      </div>

      {/* Search & Category Controls */}
      <div className="mt-5 flex flex-col md:flex-row md:items-center gap-3">
        <div className="relative flex-1">
          <label htmlFor="menu-search" className="sr-only">
            {t.menu.searchPlaceholder}
          </label>
          <Search
            className="w-4 h-4 text-[#526058] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
            aria-hidden="true"
          />
          <input
            id="menu-search"
            type="search"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder={t.menu.searchPlaceholder}
            className="w-full min-h-[44px] pl-10 pr-10 rounded-xl bg-white border border-[#DCE1DA] text-sm text-[#161B18] placeholder:text-[#738078] focus:outline-none focus:border-[#133A2C]"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => onSearchChange("")}
              aria-label={t.menu.clearSearch}
              className="w-9 h-9 flex items-center justify-center absolute right-1.5 top-1/2 -translate-y-1/2 text-[#526058] hover:text-[#161B18]"
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
          )}
        </div>

        {/* Category Segmented Tabs */}
        <div
          role="tablist"
          aria-label="Menu categories"
          className="flex items-center gap-1 p-1 bg-[#EAECE8] rounded-xl overflow-x-auto"
        >
          {CATEGORIES.map((cat) => {
            const active = category === cat;
            return (
              <button
                key={cat}
                role="tab"
                type="button"
                aria-selected={active}
                onClick={() => onCategoryChange(cat)}
                className={`min-h-[40px] px-4 rounded-lg text-sm font-medium transition-colors whitespace-nowrap shrink-0 ${
                  active
                    ? "bg-[#133A2C] text-white"
                    : "text-[#526058] hover:text-[#161B18]"
                }`}
              >
                {t.menu.categories[cat]}
              </button>
            );
          })}
        </div>
      </div>

      {/* Menu Grid or Empty State */}
      {filtered.length === 0 ? (
        <div className="mt-10 bg-white border border-[#E3E7E2] rounded-2xl p-8 text-center">
          <p className="text-base text-[#526058]">{t.menu.emptySearch}</p>
          <button
            type="button"
            onClick={() => {
              onSearchChange("");
              onCategoryChange("all");
            }}
            className="mt-4 min-h-[44px] px-5 rounded-xl bg-[#133A2C] text-white text-sm font-medium hover:bg-[#0F2F23] transition-colors"
          >
            {t.menu.clearSearch}
          </button>
        </div>
      ) : (
        <div className="mt-6 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {filtered.map((item) => {
            const khr = getItemKhr(item);
            const inCart = cart.find((c) => c.id === item.id);
            const qty = inCart ? inCart.quantity : 0;

            return (
              <article
                key={item.id}
                data-testid={`menu-card-${item.id}`}
                className={`group bg-white border border-[#E3E7E2] rounded-2xl overflow-hidden flex flex-col transition-transform duration-200 ${
                  item.soldOut ? "opacity-80" : "hover:-translate-y-0.5"
                }`}
              >
                <div className="relative">
                  <DishVisual
                    item={item}
                    lang={lang}
                    className={`aspect-[4/3] w-full ${
                      item.soldOut ? "grayscale-[45%]" : ""
                    }`}
                  />
                </div>

                <div className="p-4 sm:p-5 flex-1 flex flex-col">
                  {/* Unboxed metadata line (Zero-Pill discipline) */}
                  <p className="text-xs text-[#526058] mb-1">
                    <span>{t.menu.categories[item.category]}</span>
                    {item.spiceLevel !== "none" && (
                      <>
                        <span className="mx-1.5" aria-hidden="true">·</span>
                        <span>{t.menu.spice[item.spiceLevel]}</span>
                      </>
                    )}
                    {item.soldOut && (
                      <>
                        <span className="mx-1.5" aria-hidden="true">·</span>
                        <span className="font-semibold text-[#B91C1C]">
                          {t.menu.soldOut}
                        </span>
                      </>
                    )}
                  </p>

                  <h2 className="font-sans text-base sm:text-lg font-semibold text-[#161B18]">
                    {item.name[lang]}
                  </h2>

                  <p className="text-sm text-[#526058] mt-1.5 leading-relaxed flex-1">
                    {item.description[lang]}
                  </p>

                  <div className="mt-4 pt-3 border-t border-[#EFF2EE] flex items-center justify-between gap-3">
                    <div>
                      <p className="text-base font-bold text-[#161B18] tabular-nums">
                        {formatUsd(item.priceUsd)}
                      </p>
                      <p className="text-xs text-[#526058] tabular-nums">
                        {formatKhr(khr)}
                      </p>
                    </div>

                    {item.soldOut ? (
                      <button
                        type="button"
                        disabled
                        className="min-h-[44px] px-4 rounded-xl bg-[#EAECE8] text-[#68736C] text-sm font-semibold cursor-not-allowed whitespace-nowrap shrink-0"
                      >
                        {t.menu.soldOut}
                      </button>
                    ) : qty > 0 ? (
                      <div className="flex items-center gap-1 bg-[#EFF2EE] rounded-xl p-1">
                        <button
                          type="button"
                          onClick={() => onUpdateQty(item.id, -1)}
                          aria-label={`Decrease ${item.name[lang]}`}
                          className="min-h-[38px] min-w-[38px] rounded-lg bg-white text-[#161B18] flex items-center justify-center hover:bg-[#E3E7E2] active:scale-95 transition"
                        >
                          <Minus className="w-4 h-4" aria-hidden="true" />
                        </button>
                        <span
                          aria-label={`${item.name[lang]} quantity`}
                          className="min-w-[28px] text-center text-sm font-bold text-[#161B18] tabular-nums"
                        >
                          {qty}
                        </span>
                        <button
                          type="button"
                          onClick={() => onUpdateQty(item.id, 1)}
                          aria-label={`Increase ${item.name[lang]}`}
                          className="min-h-[38px] min-w-[38px] rounded-lg bg-[#133A2C] text-white flex items-center justify-center hover:bg-[#0F2F23] active:scale-95 transition"
                        >
                          <Plus className="w-4 h-4" aria-hidden="true" />
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => onAddItem(item.id)}
                        aria-label={`${t.menu.add} ${item.name[lang]}`}
                        className="min-h-[44px] min-w-[88px] px-4 rounded-xl bg-[#133A2C] text-white text-sm font-semibold inline-flex items-center justify-center gap-1.5 hover:bg-[#0F2F23] active:scale-[0.97] transition-all whitespace-nowrap shrink-0"
                      >
                        <Plus className="w-4 h-4" aria-hidden="true" />
                        <span>{t.menu.add}</span>
                      </button>
                    )}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}

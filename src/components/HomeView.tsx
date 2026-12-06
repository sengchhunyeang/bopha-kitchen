import { Clock, MapPin, MessageCircle, Plus, UtensilsCrossed } from "lucide-react";
import { MENU_ITEMS, RESTAURANT_INFO } from "../data/menu.js";
import { TRANSLATIONS, type Language } from "../data/translations";
import { formatKhr, formatUsd, getItemKhr, type MenuItem } from "../utils/order";
import { DishVisual } from "./DishVisual";

interface HomeViewProps {
  lang: Language;
  onOrderNow: () => void;
  onOpenContact: () => void;
  onAddItem: (id: string) => void;
}

export function HomeView({
  lang,
  onOrderNow,
  onOpenContact,
  onAddItem,
}: HomeViewProps) {
  const t = TRANSLATIONS[lang];
  const featuredItems = (MENU_ITEMS as MenuItem[]).slice(0, 3);

  return (
    <div className="space-y-12 md:space-y-16">
      {/* Hero Section */}
      <section className="max-w-6xl mx-auto px-4 sm:px-6 pt-5 md:pt-10">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-10 items-stretch">
          <div className="lg:col-span-6 flex flex-col justify-center py-2 md:py-6">
            <p className="text-xs sm:text-sm font-medium text-[#526058] mb-3">
              <span>{RESTAURANT_INFO.foodType[lang]}</span>
              <span className="mx-2" aria-hidden="true">·</span>
              <span>{t.home.locationLabel}</span>
            </p>

            <h1 className="font-display text-3xl sm:text-4xl lg:text-5xl font-semibold tracking-tight text-[#161B18] leading-[1.15] text-balance">
              {RESTAURANT_INFO.name[lang]}
            </h1>

            <p className="mt-4 text-base sm:text-lg text-[#526058] leading-relaxed max-w-xl">
              {RESTAURANT_INFO.tagline[lang]}
            </p>

            <div className="mt-7 flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={onOrderNow}
                className="min-h-[48px] px-6 rounded-xl bg-[#133A2C] text-white font-semibold text-base hover:bg-[#0F2F23] active:scale-[0.98] transition-all duration-150 inline-flex items-center gap-2.5 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#133A2C]"
              >
                <UtensilsCrossed className="w-4 h-4 text-[#F3C669]" aria-hidden="true" />
                <span>{t.home.orderNow}</span>
              </button>

              <button
                type="button"
                onClick={onOpenContact}
                className="min-h-[48px] px-5 rounded-xl bg-white border border-[#DCE1DA] text-[#161B18] font-medium text-base hover:border-[#133A2C] active:scale-[0.98] transition-all duration-150 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#133A2C]"
              >
                {t.home.viewContact}
              </button>
            </div>
          </div>

          <div className="lg:col-span-6">
            <div className="relative h-64 sm:h-80 lg:h-full min-h-[260px] lg:min-h-[380px] rounded-2xl overflow-hidden border border-[#E3E7E2] bg-[#EEF1EC]">
              <img
                src={RESTAURANT_INFO.heroImage}
                alt={`${RESTAURANT_INFO.name[lang]} — ${RESTAURANT_INFO.foodType[lang]}`}
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
            </div>
          </div>
        </div>

        {/* Full-Width Info Strip Below Hero Split */}
        <div className="mt-8 grid grid-cols-1 md:grid-cols-3 gap-4 bg-white border border-[#E3E7E2] rounded-2xl p-5 sm:p-6">
          <div className="flex items-start gap-3">
            <Clock className="w-5 h-5 text-[#133A2C] mt-0.5 shrink-0" aria-hidden="true" />
            <div>
              <p className="text-xs font-medium text-[#526058]">
                {t.home.hoursLabel}
              </p>
              <p className="text-sm font-semibold text-[#161B18] mt-0.5">
                {RESTAURANT_INFO.hours[lang]}
              </p>
            </div>
          </div>

          <div className="flex items-start gap-3 md:border-l md:border-[#E3E7E2] md:pl-5">
            <MapPin className="w-5 h-5 text-[#133A2C] mt-0.5 shrink-0" aria-hidden="true" />
            <div>
              <p className="text-xs font-medium text-[#526058]">
                {t.home.locationLabel}
              </p>
              <p className="text-sm font-semibold text-[#161B18] mt-0.5">
                {RESTAURANT_INFO.address[lang]}
              </p>
            </div>
          </div>

          <div className="flex items-start gap-3 md:border-l md:border-[#E3E7E2] md:pl-5">
            <MessageCircle className="w-5 h-5 text-[#B45309] mt-0.5 shrink-0" aria-hidden="true" />
            <div>
              <p className="text-xs font-medium text-[#526058]">
                {t.home.telegramLabel}
              </p>
              <p className="text-sm font-semibold text-[#161B18] mt-0.5">
                {t.home.telegramSub}
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Kitchen Signatures Preview */}
      <section className="max-w-6xl mx-auto px-4 sm:px-6">
        <div className="flex flex-wrap items-end justify-between gap-4 mb-6">
          <div>
            <h2 className="font-display text-2xl sm:text-3xl font-semibold text-[#161B18]">
              {t.home.featuredHeading}
            </h2>
            <p className="text-sm text-[#526058] mt-1">{t.home.featuredSub}</p>
          </div>
          <button
            type="button"
            onClick={onOrderNow}
            className="min-h-[44px] px-4 text-sm font-semibold text-[#133A2C] hover:text-[#B45309] underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
          >
            {t.home.exploreFullMenu}
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {featuredItems.map((item) => {
            const khr = getItemKhr(item);
            return (
              <article
                key={item.id}
                className="group bg-white border border-[#E3E7E2] rounded-2xl overflow-hidden flex flex-col transition-transform duration-200 hover:-translate-y-0.5"
              >
                <DishVisual
                  item={item}
                  lang={lang}
                  className="aspect-[4/3] w-full"
                />
                <div className="p-4 sm:p-5 flex-1 flex flex-col">
                  <p className="text-xs text-[#526058] mb-1">
                    <span>{t.menu.categories[item.category]}</span>
                    {item.spiceLevel !== "none" && (
                      <>
                        <span className="mx-1.5" aria-hidden="true">·</span>
                        <span>{t.menu.spice[item.spiceLevel]}</span>
                      </>
                    )}
                  </p>
                  <h3 className="text-base font-semibold text-[#161B18]">
                    {item.name[lang]}
                  </h3>
                  <p className="text-sm text-[#526058] mt-1.5 line-clamp-2 flex-1">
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
                    <button
                      type="button"
                      onClick={() => onAddItem(item.id)}
                      aria-label={`${t.menu.add} ${item.name[lang]}`}
                      className="min-h-[44px] px-4 rounded-xl bg-[#133A2C] text-white text-sm font-medium inline-flex items-center gap-1.5 hover:bg-[#0F2F23] active:scale-[0.97] transition-all whitespace-nowrap shrink-0"
                    >
                      <Plus className="w-4 h-4" aria-hidden="true" />
                      <span>{t.menu.add}</span>
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      </section>

      {/* Craft & Ordering Overview */}
      <section className="max-w-6xl mx-auto px-4 sm:px-6 pb-8">
        <div className="bg-[#133A2C] text-white rounded-2xl p-6 sm:p-8 flex flex-col md:flex-row md:items-center md:justify-between gap-6">
          <div className="max-w-2xl">
            <h2 className="font-display text-2xl sm:text-3xl font-semibold text-white text-balance">
              {t.home.storyHeading}
            </h2>
            <p className="mt-2.5 text-sm sm:text-base text-[#D7E2DC] leading-relaxed">
              {t.home.storyBody}
            </p>
          </div>
          <button
            type="button"
            onClick={onOrderNow}
            className="min-h-[48px] px-6 rounded-xl bg-[#D97706] text-white font-semibold text-base hover:bg-[#B45309] active:scale-[0.98] transition-all whitespace-nowrap shrink-0 self-start md:self-center"
          >
            {t.home.orderNow}
          </button>
        </div>
      </section>
    </div>
  );
}

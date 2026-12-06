import { ShieldCheck, ShoppingBag } from "lucide-react";
import { RESTAURANT_INFO } from "../data/menu.js";
import { TRANSLATIONS, type Language } from "../data/translations";

export type ActivePage = "home" | "menu" | "contact";

interface HeaderProps {
  lang: Language;
  onToggleLang: () => void;
  activePage: ActivePage;
  onNavigate: (page: ActivePage) => void;
  cartCount: number;
  onOpenCart: () => void;
}

export function Header({
  lang,
  onToggleLang,
  activePage,
  onNavigate,
  cartCount,
  onOpenCart,
}: HeaderProps) {
  const t = TRANSLATIONS[lang];

  return (
    <header className="sticky top-0 z-30 bg-[#F7F8F6]/92 backdrop-blur-md border-b border-[#E3E7E2]">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 h-13 md:h-16 flex items-center justify-between gap-4 md:gap-8">
        {/* Zone 1: Brand wordmark (single line, no attached pills) */}
        <button
          type="button"
          onClick={() => onNavigate("home")}
          className="text-left font-display text-lg md:text-xl font-semibold tracking-tight text-[#133A2C] whitespace-nowrap shrink-0 min-h-[44px] flex items-center focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#133A2C]"
        >
          {RESTAURANT_INFO.name[lang]}
        </button>

        {/* Zone 2: Desktop nav links + Language switcher */}
        <nav
          aria-label="Primary navigation"
          className="hidden md:flex items-center gap-7 text-sm font-medium text-[#526058]"
        >
          {(["home", "menu", "contact"] as ActivePage[]).map((page) => {
            const isActive = activePage === page;
            return (
              <button
                key={page}
                type="button"
                onClick={() => onNavigate(page)}
                className={`py-2 whitespace-nowrap shrink-0 border-b-2 transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#133A2C] ${
                  isActive
                    ? "text-[#133A2C] border-[#133A2C] font-semibold"
                    : "border-transparent hover:text-[#161B18]"
                }`}
              >
                {t.nav[page]}
              </button>
            );
          })}
          <button
            type="button"
            onClick={onToggleLang}
            aria-label={
              lang === "en" ? "Switch language to Khmer" : "Switch language to English"
            }
            className="py-2 px-2 text-sm font-medium text-[#133A2C] hover:text-[#B45309] transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#133A2C]"
          >
            {lang === "en" ? "ខ្មែរ" : "English"}
          </button>
        </nav>

        {/* Zone 3: Primary Action (Order / Cart) + Mobile Language Switch */}
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onToggleLang}
            aria-label={
              lang === "en" ? "Switch language to Khmer" : "Switch language to English"
            }
            className="md:hidden min-h-[44px] px-2.5 text-sm font-medium text-[#133A2C] hover:text-[#B45309] transition-colors whitespace-nowrap shrink-0"
          >
            {lang === "en" ? "ខ្មែរ" : "EN"}
          </button>

          <a
            href="/admin"
            title="Admin"
            aria-label="Admin panel"
            className="min-h-[40px] md:min-h-[44px] px-2.5 md:px-3 rounded-xl border border-[#D5DBD4] text-sm font-medium text-[#133A2C] flex items-center gap-1.5 hover:border-[#133A2C] hover:bg-white transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#133A2C]"
          >
            <ShieldCheck className="w-4 h-4" aria-hidden="true" />
            <span className="hidden sm:inline">Admin</span>
          </a>

          <button
            type="button"
            onClick={onOpenCart}
            aria-label={`${t.nav.cart} (${cartCount})`}
            className="min-h-[40px] md:min-h-[44px] px-3.5 md:px-4 rounded-xl bg-[#133A2C] text-white text-sm font-medium flex items-center gap-2 hover:bg-[#0F2F23] active:scale-[0.98] transition-all duration-150 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#133A2C]"
          >
            <ShoppingBag className="w-4 h-4 text-[#F3C669]" aria-hidden="true" />
            <span>{t.nav.cart}</span>
            <span className="tabular-nums font-semibold text-[#F3C669]">
              ({cartCount})
            </span>
          </button>
        </div>
      </div>
    </header>
  );
}

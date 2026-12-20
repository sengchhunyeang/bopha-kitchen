import { useEffect, useState } from "react";
import { Home, MapPin, Sparkles, UtensilsCrossed } from "lucide-react";
import { MENU_ITEMS, RESTAURANT_INFO } from "./data/menu.js";
import { TRANSLATIONS, type Language } from "./data/translations";
import {
  addToCart,
  CART_STORAGE_KEY,
  calculateCartTotals,
  removeFromCart,
  updateCartQuantity,
  type CartEntry,
  type CategoryId,
  type MenuItem,
} from "./utils/order";
import { Header, type ActivePage } from "./components/Header";
import { applyDocumentSeo, getPageFromPathname, PAGE_PATHS } from "./utils/seo";
import { HomeView } from "./components/HomeView";
import { MenuView } from "./components/MenuView";
import { ContactView } from "./components/ContactView";
import { CartAndCheckoutSheet } from "./components/CartAndCheckoutSheet";
import { AskMenuDrawer } from "./components/AskMenuDrawer";

function loadStoredCart(): CartEntry[] {
  try {
    const raw = localStorage.getItem(CART_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (x): x is CartEntry =>
        typeof x?.id === "string" &&
        typeof x?.quantity === "number" &&
        x.quantity > 0
    );
  } catch {
    return [];
  }
}

export default function App() {
  const [lang, setLang] = useState<Language>(() => {
    const param = new URLSearchParams(window.location.search).get("lang");
    return param === "km" ? "km" : "en";
  });
  const [activePage, setActivePage] = useState<ActivePage>(() =>
    getPageFromPathname(window.location.pathname)
  );
  const [category, setCategory] = useState<CategoryId>("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [cart, setCart] = useState<CartEntry[]>(loadStoredCart);
  const [isCartOpen, setIsCartOpen] = useState(false);
  const [isAiOpen, setIsAiOpen] = useState(false);

  const t = TRANSLATIONS[lang];

  useEffect(() => {
    document.documentElement.lang = lang;
    applyDocumentSeo(activePage, lang);
  }, [activePage, lang]);

  useEffect(() => {
    function handlePopState() {
      setActivePage(getPageFromPathname(window.location.pathname));
    }
    window.addEventListener("popstate", handlePopState);
    return () => window.removeEventListener("popstate", handlePopState);
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(cart));
    } catch {
      // Ignore storage quota errors
    }
  }, [cart]);

  const { totalItems } = calculateCartTotals(cart, MENU_ITEMS as MenuItem[]);

  function handleAddItem(id: string) {
    setCart((prev) => addToCart(prev, id, MENU_ITEMS as MenuItem[]));
  }

  function handleUpdateQty(id: string, delta: number) {
    setCart((prev) => updateCartQuantity(prev, id, delta));
  }

  function handleRemoveItem(id: string) {
    setCart((prev) => removeFromCart(prev, id));
  }

  function handleNavigate(page: ActivePage) {
    setActivePage(page);
    const targetPath = PAGE_PATHS[page];
    if (window.location.pathname !== targetPath) {
      window.history.pushState({}, "", targetPath);
    }
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  return (
    <div
      className={`min-h-screen flex flex-col bg-[#F7F8F6] text-[#161B18] ${
        lang === "km" ? "font-khmer" : ""
      }`}
    >
      <Header
        lang={lang}
        onToggleLang={() => setLang((prev) => (prev === "en" ? "km" : "en"))}
        activePage={activePage}
        onNavigate={handleNavigate}
        cartCount={totalItems}
        onOpenCart={() => setIsCartOpen(true)}
      />

      <main className="flex-1 pb-20 md:pb-8">
        {activePage === "home" && (
          <HomeView
            lang={lang}
            onOrderNow={() => handleNavigate("menu")}
            onOpenContact={() => handleNavigate("contact")}
            onAddItem={(id) => {
              handleAddItem(id);
              setIsCartOpen(true);
            }}
          />
        )}

        {activePage === "menu" && (
          <MenuView
            lang={lang}
            category={category}
            onCategoryChange={setCategory}
            searchQuery={searchQuery}
            onSearchChange={setSearchQuery}
            cart={cart}
            onAddItem={handleAddItem}
            onUpdateQty={handleUpdateQty}
            onOpenAi={() => setIsAiOpen(true)}
          />
        )}

        {activePage === "contact" && <ContactView lang={lang} />}
      </main>

      {/* Quiet Desktop Footer */}
      <footer className="hidden md:block border-t border-[#E3E7E2] bg-white">
        <div className="max-w-6xl mx-auto px-6 py-6 flex items-center justify-between text-xs text-[#526058]">
          <p>
            {RESTAURANT_INFO.name[lang]} · {RESTAURANT_INFO.address[lang]}
          </p>
          <div className="flex items-center gap-6">
            <button
              type="button"
              onClick={() => setIsAiOpen(true)}
              className="font-medium text-[#133A2C] hover:text-[#B45309] inline-flex items-center gap-1.5"
            >
              <Sparkles className="w-3.5 h-3.5 text-[#B45309]" aria-hidden="true" />
              <span>{t.ai.button}</span>
            </button>
            <span>{RESTAURANT_INFO.hours[lang]}</span>
          </div>
        </div>
      </footer>

      {/* Mobile Fixed Bottom Navigation Bar (56px height -> total mobile sticky <= 12.8%) */}
      <nav
        aria-label="Mobile navigation"
        className="md:hidden fixed bottom-0 left-0 right-0 z-30 h-14 bg-white/95 backdrop-blur-md border-t border-[#E3E7E2] grid grid-cols-4 items-center"
      >
        <button
          type="button"
          onClick={() => handleNavigate("home")}
          className={`h-full flex flex-col items-center justify-center gap-0.5 ${
            activePage === "home" ? "text-[#133A2C] font-semibold" : "text-[#526058]"
          }`}
        >
          <Home className="w-5 h-5" aria-hidden="true" />
          <span className="text-[11px] leading-none">{t.nav.home}</span>
        </button>

        <button
          type="button"
          onClick={() => handleNavigate("menu")}
          className={`h-full flex flex-col items-center justify-center gap-0.5 ${
            activePage === "menu" ? "text-[#133A2C] font-semibold" : "text-[#526058]"
          }`}
        >
          <UtensilsCrossed className="w-5 h-5" aria-hidden="true" />
          <span className="text-[11px] leading-none">{t.nav.menu}</span>
        </button>

        <button
          type="button"
          onClick={() => setIsAiOpen(true)}
          className="h-full flex flex-col items-center justify-center gap-0.5 text-[#B45309] font-medium"
        >
          <Sparkles className="w-5 h-5" aria-hidden="true" />
          <span className="text-[11px] leading-none truncate max-w-[76px]">
            {t.ai.button}
          </span>
        </button>

        <button
          type="button"
          onClick={() => handleNavigate("contact")}
          className={`h-full flex flex-col items-center justify-center gap-0.5 ${
            activePage === "contact" ? "text-[#133A2C] font-semibold" : "text-[#526058]"
          }`}
        >
          <MapPin className="w-5 h-5" aria-hidden="true" />
          <span className="text-[11px] leading-none">{t.nav.contact}</span>
        </button>
      </nav>

      {/* Cart / Checkout / Send Order Slide-Up Panel */}
      <CartAndCheckoutSheet
        isOpen={isCartOpen}
        onClose={() => setIsCartOpen(false)}
        lang={lang}
        cart={cart}
        onUpdateQty={handleUpdateQty}
        onRemoveItem={handleRemoveItem}
        onClearCart={() => setCart([])}
        onBrowseMenu={() => handleNavigate("menu")}
      />

      {/* Ask the Menu Gemini Assistant Drawer */}
      <AskMenuDrawer
        isOpen={isAiOpen}
        onClose={() => setIsAiOpen(false)}
        lang={lang}
      />
    </div>
  );
}

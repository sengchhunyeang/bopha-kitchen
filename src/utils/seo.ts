import type { Language } from "../data/translations";
import type { ActivePage } from "../components/Header";

export interface SeoMetadata {
  title: string;
  description: string;
  path: string;
}

export const PAGE_PATHS: Record<ActivePage, string> = {
  home: "/",
  menu: "/menu",
  contact: "/contact",
};

export function getPageFromPathname(pathname: string): ActivePage {
  const normalized = pathname.replace(/\/+$/, "") || "/";
  if (normalized === "/menu") return "menu";
  if (normalized === "/contact") return "contact";
  return "home";
}

export function getSeoMetadata(page: ActivePage, lang: Language): SeoMetadata {
  const path = PAGE_PATHS[page];

  if (lang === "km") {
    switch (page) {
      case "menu":
        return {
          path,
          title: "ម៉ឺនុយអនឡាញ — ផ្ទះបាយ បុប្ផា | អាហារខ្មែរ និងកាហ្វេភ្នំពេញ",
          description:
            "មើលម៉ឺនុយអាហារខ្មែរ កាហ្វេទឹកកក និងបង្អែមប្រចាំហាង ផ្ទះបាយ បុប្ផា ជាមួយតម្លៃដុល្លារ និងរៀល ហើយកម្ម៉ង់ផ្ទាល់តាម Telegram។",
        };
      case "contact":
        return {
          path,
          title: "ទំនាក់ទំនង និងទីតាំង — ផ្ទះបាយ បុប្ផា | ផ្លូវ ២៤០ ភ្នំពេញ",
          description:
            "មកទទួលទានឬកម្ម៉ង់ពី ផ្ទះបាយ បុប្ផា នៅផ្ទះលេខ ៤៨ ផ្លូវ ២៤០ សង្កាត់ចតុមុខ រាជធានីភ្នំពេញ។ បើករាល់ថ្ងៃ ៧:០០ ព្រឹក – ៩:០០ យប់។",
        };
      default:
        return {
          path,
          title: "ផ្ទះបាយ បុប្ផា — អាហារខ្មែរទំនើប និងកាហ្វេ | រាជធានីភ្នំពេញ",
          description:
            "រសជាតិអាហារខ្មែរប្រពៃណី ដាំស្លថ្មីៗរៀងរាល់ថ្ងៃជាមួយគ្រឿងទេសកំពត និងបន្លែធម្មជាតិ។ កម្ម៉ង់អនឡាញតាម Telegram។",
        };
    }
  }

  switch (page) {
    case "menu":
      return {
        path,
        title: "Online Menu — Bopha Kitchen | Khmer Food & Craft Cafe Phnom Penh",
        description:
          "Browse Bopha Kitchen's Cambodian menu: Fish Amok, Kampot Lok Lak, Nom Banh Chok, Khmer iced coffee, and desserts. Order online via Telegram.",
      };
    case "contact":
      return {
        path,
        title: "Hours & Location — Bopha Kitchen | Street 240, Phnom Penh",
        description:
          "Visit or message Bopha Kitchen at No. 48, Street 240, Sangkat Chaktomuk, Phnom Penh. Open daily 7:00 AM – 9:00 PM.",
      };
    default:
      return {
        path,
        title: "Bopha Kitchen — Modern Khmer Kitchen & Cafe | Phnom Penh",
        description:
          "Heritage Phnom Penh recipes cooked fresh daily with Kampot spice and organic herbs. Order Khmer dishes, craft iced coffee, and desserts online via Telegram.",
      };
  }
}

function upsertMeta(attr: "name" | "property", key: string, content: string): void {
  let el = document.head.querySelector(`meta[${attr}="${key}"]`);
  if (!el) {
    el = document.createElement("meta");
    el.setAttribute(attr, key);
    document.head.appendChild(el);
  }
  el.setAttribute("content", content);
}

function upsertCanonical(href: string): void {
  let link = document.head.querySelector('link[rel="canonical"]');
  if (!link) {
    link = document.createElement("link");
    link.setAttribute("rel", "canonical");
    document.head.appendChild(link);
  }
  link.setAttribute("href", href);
}

export function applyDocumentSeo(page: ActivePage, lang: Language): void {
  const { title, description, path } = getSeoMetadata(page, lang);
  const configuredBase = (import.meta.env.VITE_SITE_URL as string | undefined)?.trim();
  const origin = configuredBase
    ? configuredBase.replace(/\/+$/, "")
    : window.location.origin;
  const canonicalUrl = `${origin}${path}`;

  document.title = title;
  upsertMeta("name", "description", description);
  upsertMeta("property", "og:title", title);
  upsertMeta("property", "og:description", description);
  upsertMeta("property", "og:url", canonicalUrl);
  upsertMeta("property", "og:locale", lang === "km" ? "km_KH" : "en_US");
  upsertMeta("name", "twitter:title", title);
  upsertMeta("name", "twitter:description", description);
  upsertCanonical(canonicalUrl);
}

export function setNoIndexMeta(): void {
  document.title = "Admin — Bopha Kitchen";
  upsertMeta("name", "robots", "noindex, nofollow");
}

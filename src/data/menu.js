/**
 * ============================================================================
 * RESTAURANT & MENU CONFIGURATION (menu.js)
 * ============================================================================
 * Edit this single file to update your restaurant info, exchange rate,
 * categories, menu items, prices, or sold-out status.
 *
 * Tips for editing:
 * - Prices are set in USD (`priceUsd`). KHR is calculated automatically using
 *   `RESTAURANT_INFO.khrRate`, or you can override `priceKhr` on any item.
 * - Set `soldOut: true` to mark an item as "Sold out" (hides the Add button).
 * - Set `spiceLevel` to "none" | "mild" | "medium" | "hot" for AI & menu tags.
 * ============================================================================
 */

export const RESTAURANT_INFO = {
  name: {
    en: "Bopha Kitchen",
    km: "ផ្ទះបាយ បុប្ផា",
  },
  foodType: {
    en: "Modern Khmer Kitchen & Craft Cafe",
    km: "អាហារខ្មែរទំនើប និង កាហ្វេ",
  },
  tagline: {
    en: "Heritage Phnom Penh recipes cooked fresh daily with Kampot spice and organic herbs.",
    km: "រសជាតិអាហារខ្មែរប្រពៃណី ដាំស្លថ្មីៗរៀងរាល់ថ្ងៃជាមួយគ្រឿងទេសកំពត និងបន្លែធម្មជាតិ។",
  },
  address: {
    en: "No. 48, Street 240, Sangkat Chaktomuk, Phnom Penh",
    km: "ផ្ទះលេខ ៤៨ ផ្លូវ ២៤០ សង្កាត់ចតុមុខ រាជធានីភ្នំពេញ",
  },
  hours: {
    en: "Daily · 7:00 AM – 9:00 PM",
    km: "បើករាល់ថ្ងៃ · ៧:០០ ព្រឹក – ៩:០០ យប់",
  },
  phone: "+855 12 845 920",
  phoneHref: "tel:+85512845920",
  // Change this to your Telegram @username (without @) or phone number with + (e.g. "+85512845920")
  telegramHandle: "bophakitchen",
  mapUrl: "https://maps.google.com/?q=Street+240+Phnom+Penh+Cambodia",
  heroImage: "/src/assets/images/hero_khmer_table_1796560091265.jpg",
  khrRate: 4100, // 1 USD = 4,100 KHR
  social: {
    facebook: "https://facebook.com",
    instagram: "https://instagram.com",
    telegramChannel: "https://t.me/bophakitchen",
  },
};

export const MENU_ITEMS = [
  {
    id: "fish-amok",
    category: "food",
    name: {
      en: "Steamed Fish Amok",
      km: "អាម៉ុកត្រីចំហុយស្លឹកចេក",
    },
    description: {
      en: "Wild river fish soufflé steamed in banana leaf with kroeung curry, coconut cream, and kaffir lime. Served with jasmine rice.",
      km: "សាច់ត្រីទន្លេចំហុយក្នុងកន្ទោងស្លឹកចេក លាយគ្រឿងការី ខ្ទិះដូង និងស្លឹកក្រូចសើច ញ៉ាំជាមួយបាយស។",
    },
    priceUsd: 7.5,
    image: "/src/assets/images/dish_fish_amok_1796560091558.jpg",
    spiceLevel: "mild",
    dietary: ["Gluten-Free", "Signature"],
    serves: "1 person (great to share)",
    soldOut: false,
  },
  {
    id: "kampot-lok-lak",
    category: "food",
    name: {
      en: "Kampot Pepper Beef Lok Lak",
      km: "ឡុកឡាក់សាច់គោម្រេចកំពត",
    },
    description: {
      en: "Wok-seared tenderloin cubes glazed in Kampot black peppercorn soy jus over crisp lettuce, tomatoes, and lime-pepper dip.",
      km: "សាច់គោឆាជាមួយម្រេចកំពត ទទួលទានជាមួយសាឡាដ ប៉េងប៉ោះ និងទឹកជ្រលក់ម្រេចក្រូចឆ្មារ។",
    },
    priceUsd: 8.5,
    image: "/src/assets/images/dish_kampot_lok_lak_1796560091920.jpg",
    spiceLevel: "medium",
    dietary: ["Signature"],
    serves: "1–2 people",
    soldOut: false,
  },
  {
    id: "nom-banh-chok",
    category: "food",
    name: {
      en: "Nom Banh Chok Khmer Noodles",
      km: "នំបញ្ចុកសម្លខ្មែរប្រហើរ",
    },
    description: {
      en: "Fresh fermented rice noodles topped with aromatic green fish curry, banana blossom, long beans, cucumber, and garden mint.",
      km: "នំបញ្ចុកស្រស់ស្រោចទឹកសម្លប្រហើរ ជាមួយត្រយូងចេក សណ្តែកកួរ ត្រសក់ និងជីរអង្កាម។",
    },
    priceUsd: 5.5,
    image: "/src/assets/images/dish_nom_banh_chok_1796560092671.jpg",
    spiceLevel: "mild",
    dietary: ["Dairy-Free"],
    serves: "1 person",
    soldOut: false,
  },
  {
    id: "chili-lemongrass-chicken",
    category: "food",
    name: {
      en: "Chili Lemongrass Crispy Chicken",
      km: "មាន់បំពងស្លឹកគ្រៃម្ទេសហឹរ",
    },
    description: {
      en: "Golden free-range chicken tossed with crispy fried lemongrass, roasted garlic, and fiery red bird's eye chilies.",
      km: "សាច់មាន់ស្រែបំពងស្រួយ ឆាជាមួយស្លឹកគ្រៃ ខ្ទឹមសបំពង និងម្ទេសក្រហមរសជាតិហឹរឆ្ងាញ់។",
    },
    priceUsd: 6.75,
    image: null,
    svgKey: "lemongrass-chicken",
    spiceLevel: "hot",
    dietary: ["Spicy"],
    serves: "2 people (sharing plate)",
    soldOut: false,
  },
  {
    id: "khmer-iced-coffee",
    category: "drinks",
    name: {
      en: "Khmer Iced Condensed Milk Coffee",
      km: "កាហ្វេទឹកដោះគោទឹកកក",
    },
    description: {
      en: "Slow-dripped Mondulkiri dark roast poured over crushed ice and rich sweetened condensed milk.",
      km: "កាហ្វេមណ្ឌលគិរីលីងងងឹត ចម្រោះថ្មីៗជាមួយទឹកដោះគោខាប់ និងទឹកកកត្រជាក់។",
    },
    priceUsd: 2.75,
    image: "/src/assets/images/drink_khmer_iced_coffee_1796560093107.jpg",
    spiceLevel: "none",
    dietary: ["Caffeine"],
    serves: "1 glass",
    soldOut: false,
  },
  {
    id: "passionfruit-mint-fizz",
    category: "drinks",
    name: {
      en: "Fresh Passionfruit & Mint Fizz",
      km: "ទឹកផាសិនជីរអង្កាមសូដា",
    },
    description: {
      en: "Chilled Kampong Cham passionfruit pulp, wild honey, bruised mint leaves, and sparkling soda water.",
      km: "ទឹកផាសិនស្រស់ លាយទឹកឃ្មុំធម្មជាតិ ជីរអង្កាម និងសូដាត្រជាក់ស្រស់ស្រាយ។",
    },
    priceUsd: 3.0,
    image: null,
    svgKey: "passionfruit-fizz",
    spiceLevel: "none",
    dietary: ["Vegan", "Caffeine-Free"],
    serves: "1 glass",
    soldOut: false,
  },
  {
    id: "mango-sticky-rice",
    category: "desserts",
    name: {
      en: "Ripe Mango & Coconut Sticky Rice",
      km: "បាយដំណើបស្វាយទុំខ្ទិះដូង",
    },
    description: {
      en: "Sweet Keo Romeat mango paired with warm pandan-infused sticky rice, salted coconut cream, and toasted sesame.",
      km: "ស្វាយកែវរមៀតទុំផ្អែម ញ៉ាំជាមួយបាយដំណើបខ្ទិះដូង ស្លឹកតយ និងល្ងលីងឈ្ងុយ។",
    },
    priceUsd: 4.5,
    image: "/src/assets/images/dessert_mango_sticky_rice_1796560094373.jpg",
    spiceLevel: "none",
    dietary: ["Vegan", "Gluten-Free"],
    serves: "1–2 people",
    soldOut: false,
  },
  {
    id: "pandan-palm-custard",
    category: "desserts",
    name: {
      en: "Pandan & Palm Sugar Custard",
      km: "សង់ខ្យាស្លឹកតយស្ករត្នោត",
    },
    description: {
      en: "Silky steamed coconut custard sweetened with Kampong Speu palm sugar and fragrant pandan essence.",
      km: "សង់ខ្យាខ្ទិះដូងទន់រលោង ផ្សំពីស្ករត្នោតកំពង់ស្ពឺ និងក្លិនស្លឹកតយក្រអូប។",
    },
    priceUsd: 3.5,
    image: null,
    svgKey: "pandan-custard",
    spiceLevel: "none",
    dietary: ["Vegetarian", "Gluten-Free"],
    serves: "1 person",
    soldOut: true,
  },
];

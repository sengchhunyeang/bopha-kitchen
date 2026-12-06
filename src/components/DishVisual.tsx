import { useState } from "react";
import type { MenuItem } from "../utils/order";

interface DishVisualProps {
  item: MenuItem;
  lang: "en" | "km";
  className?: string;
}

function CustomDishIllustration({ svgKey }: { svgKey?: string }) {
  if (svgKey === "lemongrass-chicken") {
    return (
      <svg
        viewBox="0 0 320 240"
        className="w-full h-full"
        aria-hidden="true"
      >
        <rect width="320" height="240" fill="#F1EFE9" />
        <circle cx="160" cy="122" r="78" fill="#FFFFFF" stroke="#DCE1DA" strokeWidth="2" />
        <circle cx="160" cy="122" r="64" fill="#FAF7F0" />
        {/* Crispy chicken pieces */}
        <ellipse cx="142" cy="116" rx="28" ry="18" transform="rotate(-14 142 116)" fill="#C97A2B" />
        <ellipse cx="180" cy="118" rx="26" ry="17" transform="rotate(18 180 118)" fill="#B5651D" />
        <ellipse cx="158" cy="140" rx="27" ry="16" transform="rotate(4 158 140)" fill="#D48836" />
        {/* Crispy lemongrass strands */}
        <path d="M118 102 Q155 86 196 108" stroke="#8C9A5B" strokeWidth="3.5" fill="none" strokeLinecap="round" />
        <path d="M126 134 Q164 114 202 132" stroke="#A3B170" strokeWidth="3" fill="none" strokeLinecap="round" />
        {/* Red chilies */}
        <ellipse cx="148" cy="108" rx="6" ry="2.8" transform="rotate(28 148 108)" fill="#C83E2B" />
        <ellipse cx="176" cy="134" rx="6" ry="2.8" transform="rotate(-20 176 134)" fill="#C83E2B" />
        <ellipse cx="164" cy="118" rx="5.5" ry="2.5" transform="rotate(45 164 118)" fill="#B32D1B" />
        {/* Lime wedge */}
        <path d="M198 146 A16 16 0 0 1 174 162 Z" fill="#4E8C4A" />
        <path d="M195 148 A13 13 0 0 1 177 160 Z" fill="#9FD17B" />
      </svg>
    );
  }

  if (svgKey === "passionfruit-fizz") {
    return (
      <svg
        viewBox="0 0 320 240"
        className="w-full h-full"
        aria-hidden="true"
      >
        <rect width="320" height="240" fill="#EEF3EE" />
        <ellipse cx="160" cy="196" rx="56" ry="11" fill="#DCE4DC" />
        {/* Tall glass */}
        <path d="M124 54 L196 54 L186 192 L134 192 Z" fill="#FFFFFF" fillOpacity="0.82" stroke="#C4D0C4" strokeWidth="2" />
        {/* Golden passionfruit drink */}
        <path d="M128 88 L192 88 L184 188 L136 188 Z" fill="#F2B830" fillOpacity="0.88" />
        <path d="M132 134 L188 134 L184 188 L136 188 Z" fill="#E09419" fillOpacity="0.7" />
        {/* Ice cubes */}
        <rect x="140" y="92" width="18" height="18" rx="4" transform="rotate(12 149 101)" fill="#FFFDF5" fillOpacity="0.65" />
        <rect x="164" y="98" width="17" height="17" rx="4" transform="rotate(-14 172 106)" fill="#FFFDF5" fillOpacity="0.6" />
        {/* Passionfruit seeds */}
        <circle cx="152" cy="126" r="2.2" fill="#3D2B1F" />
        <circle cx="168" cy="144" r="2.2" fill="#3D2B1F" />
        <circle cx="148" cy="158" r="2" fill="#3D2B1F" />
        <circle cx="164" cy="168" r="2" fill="#3D2B1F" />
        {/* Mint sprig */}
        <path d="M162 66 Q178 44 194 52 Q182 72 162 66 Z" fill="#2E6F4E" />
        <path d="M160 68 Q144 46 130 56 Q142 74 160 68 Z" fill="#3B8760" />
        {/* Straw */}
        <line x1="176" y1="32" x2="156" y2="176" stroke="#133A2C" strokeWidth="4" strokeLinecap="round" />
      </svg>
    );
  }

  return (
    <svg
      viewBox="0 0 320 240"
      className="w-full h-full"
      aria-hidden="true"
    >
      <rect width="320" height="240" fill="#EFF2ED" />
      {/* Ceramic plate */}
      <ellipse cx="160" cy="150" rx="86" ry="38" fill="#FFFFFF" stroke="#D8DFD5" strokeWidth="2" />
      <ellipse cx="160" cy="148" rx="68" ry="27" fill="#F7F8F5" />
      {/* Pandan custard cup */}
      <path d="M114 106 L206 106 L194 148 Q160 158 126 148 Z" fill="#2A6B49" />
      {/* Coconut cream top */}
      <ellipse cx="160" cy="106" rx="46" ry="16" fill="#70A87D" />
      <ellipse cx="160" cy="104" rx="34" ry="10" fill="#FAF7EE" />
      {/* Palm sugar drizzle */}
      <path d="M140 104 Q158 96 178 106" stroke="#A65E2E" strokeWidth="3.5" fill="none" strokeLinecap="round" />
      {/* Pandan leaf accent */}
      <path d="M188 122 L236 96 L228 112 Z" fill="#1F573B" />
    </svg>
  );
}

export function DishVisual({ item, lang, className = "" }: DishVisualProps) {
  const [imgFailed, setImgFailed] = useState(false);

  if (!item.image || imgFailed) {
    return (
      <div
        className={`relative overflow-hidden bg-[#EEF1EC] ${className}`}
      >
        <CustomDishIllustration svgKey={item.svgKey} />
      </div>
    );
  }

  return (
    <div className={`relative overflow-hidden bg-[#EEF1EC] ${className}`}>
      <img
        src={item.image}
        alt={item.name[lang]}
        loading="lazy"
        referrerPolicy="no-referrer"
        onError={() => setImgFailed(true)}
        className="w-full h-full object-cover transition-transform duration-300 ease-out group-hover:scale-[1.03]"
      />
    </div>
  );
}

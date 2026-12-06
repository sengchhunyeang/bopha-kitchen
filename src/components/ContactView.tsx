import {
  Clock,
  ExternalLink,
  MapPin,
  MessageCircle,
  Phone,
} from "lucide-react";
import { RESTAURANT_INFO } from "../data/menu.js";
import { TRANSLATIONS, type Language } from "../data/translations";

interface ContactViewProps {
  lang: Language;
}

export function ContactView({ lang }: ContactViewProps) {
  const t = TRANSLATIONS[lang];

  return (
    <section className="max-w-6xl mx-auto px-4 sm:px-6 pt-6 pb-12">
      <div className="mb-8">
        <h1 className="font-display text-2xl sm:text-3xl font-semibold text-[#161B18]">
          {t.contact.title}
        </h1>
        <p className="text-sm sm:text-base text-[#526058] mt-1">
          {t.contact.subtitle}
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        {/* Details Card */}
        <div className="lg:col-span-7 bg-white border border-[#E3E7E2] rounded-2xl p-6 sm:p-8 space-y-6">
          <div className="flex items-start gap-4">
            <MapPin className="w-5 h-5 text-[#133A2C] mt-1 shrink-0" aria-hidden="true" />
            <div>
              <h2 className="font-sans text-sm font-semibold text-[#526058]">
                {t.contact.addressTitle}
              </h2>
              <p className="text-base font-semibold text-[#161B18] mt-1">
                {RESTAURANT_INFO.address[lang]}
              </p>
              <a
                href={RESTAURANT_INFO.mapUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-2 inline-flex items-center gap-1.5 text-sm font-semibold text-[#133A2C] hover:text-[#B45309] underline underline-offset-4 min-h-[44px]"
              >
                <span>{t.contact.openMaps}</span>
                <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
              </a>
            </div>
          </div>

          <div className="border-t border-[#EFF2EE] pt-6 flex items-start gap-4">
            <Clock className="w-5 h-5 text-[#133A2C] mt-1 shrink-0" aria-hidden="true" />
            <div>
              <h2 className="font-sans text-sm font-semibold text-[#526058]">
                {t.contact.hoursTitle}
              </h2>
              <p className="text-base font-semibold text-[#161B18] mt-1">
                {RESTAURANT_INFO.hours[lang]}
              </p>
            </div>
          </div>

          <div className="border-t border-[#EFF2EE] pt-6 flex items-start gap-4">
            <Phone className="w-5 h-5 text-[#133A2C] mt-1 shrink-0" aria-hidden="true" />
            <div className="flex-1">
              <h2 className="font-sans text-sm font-semibold text-[#526058]">
                {t.contact.phoneTitle}
              </h2>
              <p className="text-base font-semibold text-[#161B18] mt-1 tabular-nums">
                {RESTAURANT_INFO.phone}
              </p>
              <div className="mt-3 flex flex-wrap gap-3">
                <a
                  href={RESTAURANT_INFO.phoneHref}
                  className="min-h-[44px] px-4 rounded-xl bg-[#133A2C] text-white text-sm font-semibold inline-flex items-center gap-2 hover:bg-[#0F2F23]"
                >
                  <Phone className="w-4 h-4" aria-hidden="true" />
                  <span>{t.contact.callNow}</span>
                </a>
                <a
                  href={`https://t.me/${RESTAURANT_INFO.telegramHandle}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="min-h-[44px] px-4 rounded-xl bg-[#F1F3EF] text-[#161B18] text-sm font-semibold inline-flex items-center gap-2 hover:bg-[#E3E7E2]"
                >
                  <MessageCircle className="w-4 h-4 text-[#133A2C]" aria-hidden="true" />
                  <span>{t.contact.messageTelegram}</span>
                </a>
              </div>
            </div>
          </div>

          <div className="border-t border-[#EFF2EE] pt-6">
            <h2 className="font-sans text-sm font-semibold text-[#526058] mb-3">
              {t.contact.socialTitle}
            </h2>
            <div className="flex flex-wrap gap-5 text-sm font-semibold text-[#133A2C]">
              <a
                href={RESTAURANT_INFO.social.facebook}
                target="_blank"
                rel="noopener noreferrer"
                className="min-h-[44px] inline-flex items-center hover:text-[#B45309] underline underline-offset-4"
              >
                Facebook
              </a>
              <a
                href={RESTAURANT_INFO.social.instagram}
                target="_blank"
                rel="noopener noreferrer"
                className="min-h-[44px] inline-flex items-center hover:text-[#B45309] underline underline-offset-4"
              >
                Instagram
              </a>
              <a
                href={RESTAURANT_INFO.social.telegramChannel}
                target="_blank"
                rel="noopener noreferrer"
                className="min-h-[44px] inline-flex items-center hover:text-[#B45309] underline underline-offset-4"
              >
                Telegram
              </a>
            </div>
          </div>
        </div>

        {/* Phnom Penh Map Card */}
        <div className="lg:col-span-5 bg-[#133A2C] text-white rounded-2xl p-6 sm:p-8 flex flex-col justify-between min-h-[280px]">
          <div>
            <p className="text-xs font-medium text-[#C5D5CD]">
              Sangkat Chaktomuk · Khan Daun Penh
            </p>
            <h2 className="font-display text-2xl font-semibold text-white mt-2">
              {RESTAURANT_INFO.name[lang]}
            </h2>
            <p className="text-sm text-[#D7E2DC] mt-2 leading-relaxed">
              {RESTAURANT_INFO.address[lang]}
            </p>
          </div>

          {/* Minimalist stylized street map vector */}
          <div className="my-6 rounded-xl bg-[#0F2F23] border border-white/10 p-4 overflow-hidden">
            <svg viewBox="0 0 300 140" className="w-full h-28" aria-hidden="true">
              <line x1="0" y1="40" x2="300" y2="40" stroke="#235340" strokeWidth="3" />
              <line x1="0" y1="88" x2="300" y2="88" stroke="#36755B" strokeWidth="5" />
              <line x1="90" y1="0" x2="90" y2="140" stroke="#235340" strokeWidth="3" />
              <line x1="210" y1="0" x2="210" y2="140" stroke="#235340" strokeWidth="3" />
              <text x="16" y="79" fill="#9BB5A8" fontSize="10" fontFamily="sans-serif">
                Street 240 · Phnom Penh
              </text>
              <circle cx="155" cy="88" r="9" fill="#D97706" />
              <circle cx="155" cy="88" r="4" fill="#FFFFFF" />
            </svg>
          </div>

          <a
            href={RESTAURANT_INFO.mapUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="w-full min-h-[48px] rounded-xl bg-[#D97706] text-white font-semibold text-base flex items-center justify-center gap-2 hover:bg-[#B45309] transition-colors"
          >
            <MapPin className="w-4 h-4" aria-hidden="true" />
            <span>{t.contact.openMaps}</span>
          </a>
        </div>
      </div>
    </section>
  );
}

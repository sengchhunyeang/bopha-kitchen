import { useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { AlertCircle, Send, Sparkles, X } from "lucide-react";
import { TRANSLATIONS, type Language } from "../data/translations";

interface AskMenuDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  lang: Language;
}

interface ChatMessage {
  role: "user" | "model";
  text: string;
}

export function AskMenuDrawer({ isOpen, onClose, lang }: AskMenuDrawerProps) {
  const t = TRANSLATIONS[lang];
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function askQuestion(questionText: string) {
    const trimmed = questionText.trim();
    if (!trimmed || loading) return;

    const nextMessages: ChatMessage[] = [
      ...messages,
      { role: "user", text: trimmed },
    ];
    setMessages(nextMessages);
    setInput("");
    setError(null);
    setLoading(true);

    try {
      const response = await fetch("/api/ask-menu", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          question: trimmed,
          lang,
          history: messages,
        }),
      });

      const data = await response.json();
      if (!response.ok || !data?.answer) {
        setError(data?.error || t.ai.error);
      } else {
        setMessages((prev) => [...prev, { role: "model", text: data.answer }]);
      }
    } catch {
      setError(t.ai.error);
    } finally {
      setLoading(false);
    }
  }

  return (
    <AnimatePresence>
      {isOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-stretch sm:justify-end"
          role="dialog"
          aria-modal="true"
          aria-label={t.ai.title}
        >
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
            onClick={onClose}
            className="fixed inset-0 bg-black/50 backdrop-blur-[2px]"
          />

          <motion.div
            initial={{ y: 40, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 40, opacity: 0 }}
            transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
            className="relative z-10 w-full sm:max-w-md bg-[#F7F8F6] rounded-t-3xl sm:rounded-none sm:rounded-l-3xl shadow-2xl flex flex-col max-h-[88vh] sm:max-h-full sm:h-full overflow-hidden"
          >
            <div className="sm:hidden pt-3 pb-1 flex justify-center shrink-0">
              <div className="w-10 h-1.5 rounded-full bg-[#CFD6CE]" aria-hidden="true" />
            </div>

            <div className="px-5 py-3.5 bg-white border-b border-[#E3E7E2] flex items-center justify-between gap-3 shrink-0">
              <div className="flex items-center gap-2">
                <Sparkles className="w-5 h-5 text-[#B45309]" aria-hidden="true" />
                <div>
                  <h2 className="font-display text-lg font-semibold text-[#161B18]">
                    {t.ai.title}
                  </h2>
                </div>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close"
                className="min-h-[44px] min-w-[44px] -mr-2 flex items-center justify-center rounded-xl text-[#526058] hover:text-[#161B18]"
              >
                <X className="w-5 h-5" aria-hidden="true" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-5 space-y-4">
              {messages.length === 0 && (
                <div className="space-y-3">
                  <p className="text-sm text-[#526058]">{t.ai.subtitle}</p>
                  <div className="flex flex-wrap gap-2">
                    {t.ai.suggestions.map((suggestion) => (
                      <button
                        key={suggestion}
                        type="button"
                        onClick={() => askQuestion(suggestion)}
                        className="min-h-[40px] px-3.5 py-2 rounded-xl bg-white border border-[#DCE1DA] text-sm text-[#161B18] text-left hover:border-[#133A2C] transition-colors"
                      >
                        {suggestion}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {messages.map((msg, idx) => (
                <div
                  key={idx}
                  className={`flex ${
                    msg.role === "user" ? "justify-end" : "justify-start"
                  }`}
                >
                  <div
                    className={`max-w-[85%] rounded-2xl px-4 py-3 text-sm leading-relaxed whitespace-pre-wrap ${
                      msg.role === "user"
                        ? "bg-[#133A2C] text-white"
                        : "bg-white border border-[#E3E7E2] text-[#161B18]"
                    }`}
                  >
                    {msg.text}
                  </div>
                </div>
              ))}

              {loading && (
                <div className="flex justify-start">
                  <div className="bg-white border border-[#E3E7E2] rounded-2xl px-4 py-3 text-sm text-[#526058]">
                    {t.ai.thinking}
                  </div>
                </div>
              )}

              {error && (
                <div className="bg-[#FEF2F2] border border-[#FECACA] rounded-xl p-3 text-sm text-[#B91C1C] flex items-start gap-2">
                  <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" aria-hidden="true" />
                  <span>{error}</span>
                </div>
              )}
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                askQuestion(input);
              }}
              className="p-4 bg-white border-t border-[#E3E7E2] flex items-center gap-2 shrink-0"
            >
              <label htmlFor="ask-menu-input" className="sr-only">
                {t.ai.placeholder}
              </label>
              <input
                id="ask-menu-input"
                type="text"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder={t.ai.placeholder}
                className="flex-1 min-h-[44px] px-3.5 rounded-xl bg-[#F7F8F6] border border-[#DCE1DA] text-sm text-[#161B18] focus:outline-none focus:border-[#133A2C]"
              />
              <button
                type="submit"
                disabled={loading || !input.trim()}
                aria-label={t.ai.send}
                className="min-h-[44px] min-w-[44px] px-4 rounded-xl bg-[#133A2C] text-white font-medium text-sm flex items-center justify-center gap-1.5 disabled:opacity-45 hover:bg-[#0F2F23]"
              >
                <Send className="w-4 h-4" aria-hidden="true" />
                <span className="hidden sm:inline">{t.ai.send}</span>
              </button>
            </form>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}

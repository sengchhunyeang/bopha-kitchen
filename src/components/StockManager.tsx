import { useEffect, useRef, useState, type KeyboardEvent } from "react";
import { ClipboardList, Download, Loader2, Send } from "lucide-react";
import type { MenuItem } from "../utils/order";
import { api } from "../utils/adminApi";
import {
  STOCK_STATUS_LABEL,
  clampStock,
  getStockStatus,
  type AlertType,
  type StockState,
} from "../utils/stock";

type StockRow = StockState & { itemId: string; updatedAt: string };
type Change = { remaining?: number; delta?: number; threshold?: number };
type UpdateResponse = {
  stock: StockRow;
  alert: { type: AlertType; ok: boolean; error?: string } | null;
};

const DEFAULT_THRESHOLD = 5;
const QUICK_ADD = [5, 10, 20];

const BADGE: Record<string, string> = {
  ok: "bg-[#E7F4EC] text-[#146C43] border-[#BFE3CD]",
  low: "bg-[#FFF3E0] text-[#B45309] border-[#F8D7A8]",
  out: "bg-[#FDECEA] text-[#B42318] border-[#F5C2BC]",
  none: "bg-[#F1F4F0] text-[#6B776F] border-[#E3E7E2]",
};

/** Number input that commits on Enter or blur (not on every keystroke). */
function CommitInput({
  value,
  placeholder,
  label,
  onCommit,
}: {
  value: number | null;
  placeholder?: string;
  label: string;
  onCommit: (n: number) => void;
}) {
  const [text, setText] = useState(value === null ? "" : String(value));
  useEffect(() => setText(value === null ? "" : String(value)), [value]);

  function commit() {
    if (text.trim() === "") {
      setText(value === null ? "" : String(value));
      return;
    }
    const n = clampStock(Number(text));
    if (!Number.isFinite(n)) return setText(value === null ? "" : String(value));
    if (n !== value) onCommit(n);
    else setText(String(n));
  }

  return (
    <input
      type="number"
      min={0}
      step={1}
      inputMode="numeric"
      aria-label={label}
      value={text}
      placeholder={placeholder}
      onChange={(e) => setText(e.target.value)}
      onBlur={commit}
      onKeyDown={(e: KeyboardEvent<HTMLInputElement>) => {
        if (e.key === "Enter") (e.target as HTMLInputElement).blur();
      }}
      className="w-20 rounded-md border border-[#D5DBD4] bg-white px-2 py-1 text-sm text-right tabular-nums focus:outline-none focus:ring-2 focus:ring-[#133A2C]/30"
    />
  );
}

export function StockManager({
  items,
  password,
  onToast,
}: {
  items: MenuItem[];
  password: string;
  onToast: (t: { kind: "ok" | "error"; text: string }) => void;
}) {
  const [rows, setRows] = useState<Record<string, StockRow>>({});
  const [loading, setLoading] = useState(true);
  const [telegramReady, setTelegramReady] = useState<boolean | null>(null);
  const [busy, setBusy] = useState<"test" | "summary" | "excel" | "download" | "backup" | null>(null);
  const seq = useRef<Record<string, number>>({});

  useEffect(() => {
    api<{ telegram: { configured: boolean }; stock: StockRow[] }>("/api/admin/stock", password)
      .then(({ telegram, stock }) => {
        setTelegramReady(telegram.configured);
        setRows(Object.fromEntries(stock.map((r) => [r.itemId, r])));
      })
      .catch((e) => onToast({ kind: "error", text: e instanceof Error ? e.message : "Could not load stock" }))
      .finally(() => setLoading(false));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [password]);

  async function change(item: MenuItem, c: Change) {
    const prev = rows[item.id];
    // Optimistic update so the status badge changes instantly.
    if (prev || c.remaining !== undefined) {
      const remaining = clampStock((c.remaining ?? prev?.remaining ?? 0) + (c.delta ?? 0));
      const threshold = c.threshold ?? prev?.threshold ?? DEFAULT_THRESHOLD;
      setRows((r) => ({
        ...r,
        [item.id]: {
          itemId: item.id,
          lowAlertSent: prev?.lowAlertSent ?? false,
          outAlertSent: prev?.outAlertSent ?? false,
          updatedAt: new Date().toISOString(),
          remaining,
          threshold,
        },
      }));
    }
    const body: Change = { ...c };
    if (!prev && body.threshold === undefined) body.threshold = DEFAULT_THRESHOLD;

    const mySeq = (seq.current[item.id] = (seq.current[item.id] ?? 0) + 1);
    try {
      const res = await api<UpdateResponse>(`/api/admin/stock/${encodeURIComponent(item.id)}`, password, {
        method: "POST",
        body: JSON.stringify(body),
      });
      if (seq.current[item.id] === mySeq) setRows((r) => ({ ...r, [item.id]: res.stock }));
      if (res.alert?.ok) {
        onToast({
          kind: "ok",
          text: `${res.alert.type === "out" ? "🚨 អស់ស្តុក" : "⚠️ ជិតអស់"} — បានផ្ញើទៅ Telegram`,
        });
      } else if (res.alert) {
        console.error("Telegram alert failed:", res.alert.error);
        onToast({ kind: "error", text: `ស្តុកបានរក្សាទុក ប៉ុន្តែ Telegram បរាជ័យ: ${res.alert.error}` });
      }
    } catch (e) {
      // Stock update itself failed: roll back the optimistic change.
      if (seq.current[item.id] === mySeq) {
        setRows((r) => {
          const next = { ...r };
          if (prev) next[item.id] = prev;
          else delete next[item.id];
          return next;
        });
      }
      onToast({ kind: "error", text: e instanceof Error ? e.message : "Could not save stock" });
    }
  }

  async function sendTest() {
    setBusy("test");
    try {
      await api("/api/notify", password, { method: "POST", body: JSON.stringify({ type: "test" }) });
      onToast({ kind: "ok", text: "✅ បានផ្ញើសារសាកល្បងទៅ Telegram" });
    } catch (e) {
      console.error("Telegram test failed:", e);
      onToast({ kind: "error", text: e instanceof Error ? e.message : "Telegram test failed" });
    } finally {
      setBusy(null);
    }
  }

  async function sendExcel() {
    setBusy("excel");
    try {
      const r = await api<{ filename: string }>("/api/admin/stock-report", password, { method: "POST" });
      onToast({ kind: "ok", text: `📊 បានផ្ញើ ${r.filename} ទៅ Telegram` });
    } catch (e) {
      console.error("Telegram Excel report failed:", e);
      onToast({ kind: "error", text: e instanceof Error ? e.message : "Excel report failed" });
    } finally {
      setBusy(null);
    }
  }

  async function sendBackup() {
    setBusy("backup");
    try {
      const r = await api<{ filename: string }>("/api/admin/backup", password, { method: "POST" });
      onToast({ kind: "ok", text: `💾 បានផ្ញើ backup ${r.filename} ទៅ Telegram` });
    } catch (e) {
      console.error("Telegram backup failed:", e);
      onToast({ kind: "error", text: e instanceof Error ? e.message : "Backup failed" });
    } finally {
      setBusy(null);
    }
  }

  async function downloadExcel() {
    setBusy("download");
    try {
      const res = await fetch("/api/admin/stock-report.xlsx", {
        headers: { "x-admin-password": password },
      });
      if (!res.ok) throw new Error((await res.json().catch(() => ({})))?.error || `Download failed (${res.status})`);
      const name =
        res.headers.get("Content-Disposition")?.match(/filename="([^"]+)"/)?.[1] ?? "stock-report.xlsx";
      const url = URL.createObjectURL(await res.blob());
      const a = document.createElement("a");
      a.href = url;
      a.download = name;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 5000);
    } catch (e) {
      onToast({ kind: "error", text: e instanceof Error ? e.message : "Download failed" });
    } finally {
      setBusy(null);
    }
  }

  async function sendSummary() {
    setBusy("summary");
    try {
      const r = await api<{ count: number }>("/api/admin/stock-summary", password, { method: "POST" });
      onToast({ kind: "ok", text: `📋 បានផ្ញើសង្ខេប (${r.count} មុខ) ទៅ Telegram` });
    } catch (e) {
      console.error("Telegram summary failed:", e);
      onToast({ kind: "error", text: e instanceof Error ? e.message : "Summary failed" });
    } finally {
      setBusy(null);
    }
  }

  const counts = items.reduce(
    (acc, it) => {
      const r = rows[it.id];
      if (r) acc[getStockStatus(r)]++;
      return acc;
    },
    { ok: 0, low: 0, out: 0 }
  );

  return (
    <div className="space-y-6">
      {/* Telegram settings */}
      <section className="bg-white rounded-2xl border border-[#E3E7E2] p-5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h3 className="text-sm font-semibold text-[#133A2C]">ការជូនដំណឹង Telegram · Alerts</h3>
          <p className="text-xs text-[#6B776F] mt-1">
            {telegramReady === null
              ? "…"
              : telegramReady
                ? "✅ Bot បានភ្ជាប់ — ជូនដំណឹងពេលស្តុកជិតអស់ · Excel + Backup ស្វ័យប្រវត្តិរាល់ថ្ងៃ 5:00 ល្ងាច"
                : "⚠️ មិនទាន់កំណត់ TELEGRAM_BOT_TOKEN / TELEGRAM_CHAT_ID នៅលើ server"}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={sendTest}
            disabled={busy !== null}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#D5DBD4] bg-white px-3 py-2 text-sm font-medium text-[#133A2C] hover:bg-[#F1F4F0] disabled:opacity-60"
          >
            {busy === "test" ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
            ផ្ញើសារសាកល្បង
          </button>
          <button
            type="button"
            onClick={sendSummary}
            disabled={busy !== null}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#133A2C] text-white px-3 py-2 text-sm font-semibold hover:bg-[#0E2C21] disabled:opacity-60"
          >
            {busy === "summary" ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <ClipboardList className="w-4 h-4" />
            )}
            📋 សង្ខេបប្រចាំថ្ងៃ
          </button>
          <button
            type="button"
            onClick={sendExcel}
            disabled={busy !== null}
            title="ផ្ញើរបាយការណ៍ Excel ទៅ Telegram ឥឡូវនេះ (ផ្ញើស្វ័យប្រវត្តិរាល់ថ្ងៃ ម៉ោង 5:00 ល្ងាច)"
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#B45309] text-white px-3 py-2 text-sm font-semibold hover:bg-[#9A4708] disabled:opacity-60"
          >
            {busy === "excel" ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
            📊 ផ្ញើ Excel
          </button>
          <button
            type="button"
            onClick={downloadExcel}
            disabled={busy !== null}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#D5DBD4] bg-white px-3 py-2 text-sm font-medium text-[#133A2C] hover:bg-[#F1F4F0] disabled:opacity-60"
          >
            {busy === "download" ? <Loader2 className="w-4 h-4 animate-spin" /> : <Download className="w-4 h-4" />}
            ទាញយក Excel
          </button>
          <button
            type="button"
            onClick={sendBackup}
            disabled={busy !== null}
            title="ផ្ញើ backup database (មុខម្ហូប + ស្តុក) ទៅ Telegram ឥឡូវនេះ (ផ្ញើស្វ័យប្រវត្តិរាល់ថ្ងៃ ម៉ោង 5:00 ល្ងាច)"
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#D5DBD4] bg-white px-3 py-2 text-sm font-medium text-[#133A2C] hover:bg-[#F1F4F0] disabled:opacity-60"
          >
            {busy === "backup" ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
            💾 Backup ទៅ Telegram
          </button>
        </div>
      </section>

      {/* Stock table */}
      <section className="bg-white rounded-2xl border border-[#E3E7E2] overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 border-b border-[#E3E7E2]">
          <p className="text-sm font-semibold">
            ស្តុក <span className="text-[#6B776F] font-normal">({items.length})</span>
          </p>
          <p className="text-xs text-[#6B776F]">
            <span className="text-[#146C43]">គ្រប់គ្រាន់ {counts.ok}</span> ·{" "}
            <span className="text-[#B45309]">ជិតអស់ {counts.low}</span> ·{" "}
            <span className="text-[#B42318]">អស់ស្តុក {counts.out}</span> · រក្សាទុកភ្លាមៗ
          </p>
        </div>
        {loading ? (
          <div className="p-10 flex justify-center text-[#6B776F]">
            <Loader2 className="w-5 h-5 animate-spin" />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-[#F7F8F6] text-xs text-[#526058]">
                <tr>
                  <th className="text-left font-semibold px-4 py-2.5">ផលិតផល</th>
                  <th className="text-right font-semibold px-3 py-2.5">នៅសល់</th>
                  <th className="text-right font-semibold px-3 py-2.5">កម្រិតជូនដំណឹង</th>
                  <th className="text-left font-semibold px-3 py-2.5">ស្ថានភាព</th>
                  <th className="text-left font-semibold px-4 py-2.5">បន្ថែមរហ័ស</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EEF1ED]">
                {items.map((it) => {
                  const r = rows[it.id];
                  const status = r ? getStockStatus(r) : "none";
                  return (
                    <tr key={it.id} className="hover:bg-[#FAFBF9]">
                      <td className="px-4 py-2.5">
                        <p className="font-medium">{it.name.km || it.name.en}</p>
                        <p className="text-[11px] text-[#6B776F]">{it.name.en}</p>
                      </td>
                      <td className="px-3 py-2.5 text-right">
                        <CommitInput
                          value={r ? r.remaining : null}
                          placeholder="—"
                          label={`Remaining: ${it.name.en}`}
                          onCommit={(n) => change(it, { remaining: n })}
                        />
                      </td>
                      <td className="px-3 py-2.5 text-right">
                        <CommitInput
                          value={r ? r.threshold : null}
                          placeholder={String(DEFAULT_THRESHOLD)}
                          label={`Alert threshold: ${it.name.en}`}
                          onCommit={(n) =>
                            r
                              ? change(it, { threshold: n })
                              : onToast({ kind: "error", text: "សូមបញ្ចូល «នៅសល់» ជាមុនសិន" })
                          }
                        />
                      </td>
                      <td className="px-3 py-2.5">
                        <span
                          className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold whitespace-nowrap ${BADGE[status]}`}
                        >
                          {status === "none" ? "មិនទាន់តាមដាន" : STOCK_STATUS_LABEL[status]}
                        </span>
                      </td>
                      <td className="px-4 py-2.5">
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            disabled={!r || r.remaining === 0}
                            onClick={() => change(it, { delta: -1 })}
                            aria-label={`Sold 1: ${it.name.en}`}
                            title="លក់ 1"
                            className="rounded-md border border-[#D5DBD4] px-2 py-1 text-xs font-semibold text-[#526058] hover:bg-[#F1F4F0] disabled:opacity-30"
                          >
                            −1
                          </button>
                          {QUICK_ADD.map((n) => (
                            <button
                              key={n}
                              type="button"
                              onClick={() =>
                                r ? change(it, { delta: n }) : change(it, { remaining: n })
                              }
                              aria-label={`Add ${n}: ${it.name.en}`}
                              className="rounded-md bg-[#EEF4EF] px-2 py-1 text-xs font-semibold text-[#133A2C] hover:bg-[#DCEBE0]"
                            >
                              +{n}
                            </button>
                          ))}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}

import { useEffect, useMemo, useRef, useState, type FormEvent, type ReactNode } from "react";
import {
  ArrowDown,
  ArrowUp,
  Check,
  ExternalLink,
  ImageUp,
  Loader2,
  LogOut,
  Package,
  Plus,
  RotateCcw,
  Save,
  Store,
  Trash2,
  UtensilsCrossed,
} from "lucide-react";
import { getCurrentSiteData, applySiteData, type SiteData } from "../data/siteData";
import { formatKhr, formatUsd, getItemKhr, type MenuItem } from "../utils/order";
import { DishVisual } from "./DishVisual";
import { StockManager } from "./StockManager";
import { api } from "../utils/adminApi";
import { ChangePasswordCard } from "./ChangePasswordCard";

const PW_KEY = "bopha_admin_pw";

type Tab = "menu" | "stock" | "info";
type Toast = { kind: "ok" | "error"; text: string } | null;

/* ----------------------------------------------------------------------------
 * Small form building blocks
 * ------------------------------------------------------------------------- */

function Field({
  label,
  hint,
  children,
}: {
  label: string;
  hint?: string;
  children: ReactNode;
}) {
  return (
    <label className="block">
      <span className="block text-xs font-semibold text-[#2A332E] mb-1">{label}</span>
      {children}
      {hint && <span className="block text-[11px] text-[#6B776F] mt-1">{hint}</span>}
    </label>
  );
}

const inputCls =
  "w-full rounded-lg border border-[#D5DBD4] bg-white px-3 py-2 text-sm text-[#161B18] focus:outline-none focus:ring-2 focus:ring-[#133A2C]/30 focus:border-[#133A2C]";

function TextInput(props: {
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
  type?: string;
  lang?: string;
}) {
  return (
    <input
      type={props.type || "text"}
      lang={props.lang}
      value={props.value}
      placeholder={props.placeholder}
      onChange={(e) => props.onChange(e.target.value)}
      className={`${inputCls} ${props.lang === "km" ? "font-khmer" : ""}`}
    />
  );
}

function TextArea(props: { value: string; onChange: (v: string) => void; lang?: string }) {
  return (
    <textarea
      lang={props.lang}
      value={props.value}
      rows={3}
      onChange={(e) => props.onChange(e.target.value)}
      className={`${inputCls} resize-y ${props.lang === "km" ? "font-khmer" : ""}`}
    />
  );
}

function BiField({
  label,
  value,
  onChange,
  multiline,
}: {
  label: string;
  value: { en: string; km: string };
  onChange: (v: { en: string; km: string }) => void;
  multiline?: boolean;
}) {
  const C = multiline ? TextArea : TextInput;
  return (
    <div className="grid sm:grid-cols-2 gap-3">
      <Field label={`${label} · ខ្មែរ`}>
        <C lang="km" value={value.km} onChange={(km) => onChange({ ...value, km })} />
      </Field>
      <Field label={`${label} · English`}>
        <C value={value.en} onChange={(en) => onChange({ ...value, en })} />
      </Field>
    </div>
  );
}

function Toggle({
  checked,
  onChange,
  label,
}: {
  checked: boolean;
  onChange: (v: boolean) => void;
  label: string;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={() => onChange(!checked)}
      className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors ${
        checked ? "bg-[#B42318]" : "bg-[#C9D1C8]"
      }`}
    >
      <span
        className={`inline-block h-5 w-5 rounded-full bg-white shadow transition-transform ${
          checked ? "translate-x-5" : "translate-x-0.5"
        }`}
      />
    </button>
  );
}

function Card({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="bg-white rounded-2xl border border-[#E3E7E2] p-5 space-y-4">
      <h3 className="text-sm font-semibold text-[#133A2C]">{title}</h3>
      {children}
    </section>
  );
}

/* ----------------------------------------------------------------------------
 * Image picker (URL or upload)
 * ------------------------------------------------------------------------- */

function ImagePicker({
  value,
  onChange,
  password,
  onError,
}: {
  value: string;
  onChange: (v: string) => void;
  password: string;
  onError: (msg: string) => void;
}) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);

  async function handleFile(file: File) {
    if (file.size > 6 * 1024 * 1024) {
      onError("រូបភាពធំពេក (អតិបរមា 6MB) · Image too large (max 6 MB)");
      return;
    }
    setBusy(true);
    try {
      const dataUrl = await new Promise<string>((resolve, reject) => {
        const r = new FileReader();
        r.onload = () => resolve(String(r.result));
        r.onerror = () => reject(new Error("Could not read file"));
        r.readAsDataURL(file);
      });
      const { url } = await api<{ url: string }>("/api/admin/upload", password, {
        method: "POST",
        body: JSON.stringify({ dataUrl }),
      });
      onChange(url);
    } catch (e) {
      onError(e instanceof Error ? e.message : "Upload failed");
    } finally {
      setBusy(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  }

  return (
    <div className="flex gap-2">
      <input
        type="text"
        value={value}
        placeholder="/uploads/... ឬ https://..."
        onChange={(e) => onChange(e.target.value)}
        className={inputCls}
      />
      <input
        ref={fileRef}
        type="file"
        accept="image/png,image/jpeg,image/webp,image/gif"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) handleFile(f);
        }}
      />
      <button
        type="button"
        onClick={() => fileRef.current?.click()}
        disabled={busy}
        className="shrink-0 inline-flex items-center gap-1.5 rounded-lg border border-[#D5DBD4] bg-white px-3 text-sm font-medium text-[#133A2C] hover:bg-[#F1F4F0] disabled:opacity-60"
      >
        {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <ImageUp className="w-4 h-4" />}
        <span>បង្ហោះ</span>
      </button>
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * Login screen
 * ------------------------------------------------------------------------- */

function LoginScreen({ onLogin }: { onLogin: (pw: string) => void }) {
  const [pw, setPw] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      await api("/api/admin/login", pw, { method: "POST" });
      sessionStorage.setItem(PW_KEY, pw);
      onLogin(pw);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Login failed");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-[#F7F8F6] px-4 font-khmer">
      <form
        onSubmit={submit}
        className="w-full max-w-sm bg-white rounded-2xl border border-[#E3E7E2] p-7 space-y-5 shadow-sm"
      >
        <div>
          <p className="text-xs uppercase tracking-wider text-[#B45309] font-semibold">Admin</p>
          <h1 className="font-display text-2xl font-semibold text-[#133A2C] mt-1">
            ផ្ទាំងគ្រប់គ្រង
          </h1>
          <p className="text-sm text-[#526058] mt-1">
            បញ្ចូលពាក្យសម្ងាត់ដើម្បីកែប្រែមុខម្ហូប និងតម្លៃ
          </p>
        </div>
        <Field label="ពាក្យសម្ងាត់ · Password">
          <input
            type="password"
            autoFocus
            autoComplete="current-password"
            value={pw}
            onChange={(e) => setPw(e.target.value)}
            className={inputCls}
          />
        </Field>
        {error && <p className="text-sm text-[#B42318]">{error}</p>}
        <button
          type="submit"
          disabled={busy || !pw}
          className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-[#133A2C] text-white py-2.5 text-sm font-semibold hover:bg-[#0E2C21] disabled:opacity-60"
        >
          {busy && <Loader2 className="w-4 h-4 animate-spin" />}
          ចូល · Log in
        </button>
        <a href="/" className="block text-center text-xs text-[#526058] hover:text-[#133A2C]">
          ← ត្រឡប់ទៅគេហទំព័រ
        </a>
      </form>
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * Menu item editor
 * ------------------------------------------------------------------------- */

function slugify(s: string) {
  return (
    s
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 40) || "item"
  );
}

function ItemEditor({
  item,
  khrRate,
  password,
  onChange,
  onDelete,
  onError,
}: {
  item: MenuItem;
  khrRate: number;
  password: string;
  onChange: (next: MenuItem) => void;
  onDelete: () => void;
  onError: (msg: string) => void;
}) {
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [dietaryText, setDietaryText] = useState(item.dietary.join(", "));
  useEffect(() => {
    setConfirmDelete(false);
    setDietaryText(item.dietary.join(", "));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [item.id]);

  const set = <K extends keyof MenuItem>(k: K, v: MenuItem[K]) => onChange({ ...item, [k]: v });
  const autoKhr = Math.round((item.priceUsd * khrRate) / 100) * 100;

  return (
    <div className="space-y-4">
      <div className="bg-white rounded-2xl border border-[#E3E7E2] overflow-hidden">
        <div className="aspect-[16/7] bg-[#F1EFE9]">
          <DishVisual item={item} lang="km" className="w-full h-full" />
        </div>
        <div className="p-5 flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="font-khmer font-semibold text-[#161B18]">{item.name.km || item.name.en}</p>
            <p className="text-sm text-[#526058]">
              {formatUsd(item.priceUsd)} · {formatKhr(getItemKhr(item, khrRate))}
            </p>
          </div>
          <label className="inline-flex items-center gap-2 text-sm font-medium text-[#2A332E]">
            <Toggle
              checked={item.soldOut}
              onChange={(v) => set("soldOut", v)}
              label="Sold out"
            />
            <span className={item.soldOut ? "text-[#B42318]" : ""}>អស់ពីស្តុក · Sold out</span>
          </label>
        </div>
      </div>

      <Card title="តម្លៃ · Price">
        <div className="grid sm:grid-cols-2 gap-3">
          <Field label="តម្លៃ USD ($)">
            <input
              type="number"
              min={0}
              step="0.05"
              value={Number.isFinite(item.priceUsd) ? item.priceUsd : ""}
              onChange={(e) => set("priceUsd", e.target.value === "" ? 0 : Number(e.target.value))}
              className={inputCls}
            />
          </Field>
          <Field
            label="តម្លៃ KHR (៛) — ស្រេចចិត្ត"
            hint={`ទុកទទេ = គណនាស្វ័យប្រវត្តិ (${formatKhr(autoKhr)})`}
          >
            <input
              type="number"
              min={0}
              step="100"
              value={item.priceKhr ?? ""}
              placeholder={String(autoKhr)}
              onChange={(e) => {
                const next = { ...item };
                if (e.target.value === "") delete next.priceKhr;
                else next.priceKhr = Number(e.target.value);
                onChange(next);
              }}
              className={inputCls}
            />
          </Field>
        </div>
      </Card>

      <Card title="ឈ្មោះ និងការពិពណ៌នា · Name & description">
        <BiField label="ឈ្មោះ" value={item.name} onChange={(v) => set("name", v)} />
        <BiField
          label="ការពិពណ៌នា"
          value={item.description}
          onChange={(v) => set("description", v)}
          multiline
        />
      </Card>

      <Card title="ព័ត៌មានលម្អិត · Details">
        <div className="grid sm:grid-cols-2 gap-3">
          <Field label="ប្រភេទ · Category">
            <select
              value={item.category}
              onChange={(e) => set("category", e.target.value as MenuItem["category"])}
              className={inputCls}
            >
              <option value="food">ម្ហូប · Food</option>
              <option value="drinks">ភេសជ្ជៈ · Drinks</option>
              <option value="desserts">បង្អែម · Desserts</option>
            </select>
          </Field>
          <Field label="កម្រិតហឹរ · Spice level">
            <select
              value={item.spiceLevel}
              onChange={(e) => set("spiceLevel", e.target.value as MenuItem["spiceLevel"])}
              className={inputCls}
            >
              <option value="none">មិនហឹរ · None</option>
              <option value="mild">ហឹរតិច · Mild</option>
              <option value="medium">ហឹរមធ្យម · Medium</option>
              <option value="hot">ហឹរខ្លាំង · Hot</option>
            </select>
          </Field>
          <Field label="សម្រាប់ · Serves">
            <TextInput value={item.serves} onChange={(v) => set("serves", v)} />
          </Field>
          <Field label="ស្លាក · Tags" hint="បំបែកដោយក្បៀស ឧ. Vegan, Signature">
            <TextInput
              value={dietaryText}
              onChange={(v) => {
                setDietaryText(v);
                set(
                  "dietary",
                  v.split(",").map((s) => s.trim()).filter(Boolean)
                );
              }}
            />
          </Field>
        </div>
        <Field label="រូបភាព · Image" hint="ទុកទទេ = ប្រើរូបគំនូរលំនាំដើម">
          <ImagePicker
            value={item.image ?? ""}
            onChange={(v) => set("image", v || null)}
            password={password}
            onError={onError}
          />
        </Field>
        <Field label="ID" hint="ប្រើក្នុងកន្ត្រកទំនិញ — មិនគួរប្តូរញឹកញាប់">
          <TextInput value={item.id} onChange={(v) => set("id", slugify(v))} />
        </Field>
      </Card>

      <div className="flex justify-end">
        {confirmDelete ? (
          <div className="flex items-center gap-2">
            <span className="text-sm text-[#B42318]">លុបមុខម្ហូបនេះ?</span>
            <button
              type="button"
              onClick={onDelete}
              className="rounded-lg bg-[#B42318] text-white px-3 py-2 text-sm font-semibold"
            >
              បាទ/ចាស លុប
            </button>
            <button
              type="button"
              onClick={() => setConfirmDelete(false)}
              className="rounded-lg border border-[#D5DBD4] px-3 py-2 text-sm"
            >
              បោះបង់
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => setConfirmDelete(true)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#F1C9C4] text-[#B42318] px-3 py-2 text-sm font-medium hover:bg-[#FDF2F1]"
          >
            <Trash2 className="w-4 h-4" /> លុបមុខម្ហូប · Delete
          </button>
        )}
      </div>
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * Restaurant info editor
 * ------------------------------------------------------------------------- */

function InfoEditor({
  info,
  onChange,
  password,
  onError,
}: {
  info: SiteData["info"];
  onChange: (next: SiteData["info"]) => void;
  password: string;
  onError: (msg: string) => void;
}) {
  const set = <K extends keyof SiteData["info"]>(k: K, v: SiteData["info"][K]) =>
    onChange({ ...info, [k]: v });

  return (
    <div className="space-y-4">
      <Card title="ហាង · Restaurant">
        <BiField label="ឈ្មោះហាង" value={info.name} onChange={(v) => set("name", v)} />
        <BiField label="ប្រភេទអាហារ" value={info.foodType} onChange={(v) => set("foodType", v)} />
        <BiField label="ស្លោក" value={info.tagline} onChange={(v) => set("tagline", v)} multiline />
        <Field label="រូបភាពធំទំព័រដើម · Hero image">
          <ImagePicker
            value={info.heroImage}
            onChange={(v) => set("heroImage", v)}
            password={password}
            onError={onError}
          />
        </Field>
      </Card>

      <Card title="អត្រាប្តូរប្រាក់ · Exchange rate">
        <Field label="1 USD = ? KHR" hint="តម្លៃជារៀលនៃមុខម្ហូបទាំងអស់គណនាតាមអត្រានេះ">
          <input
            type="number"
            min={1}
            step={10}
            value={info.khrRate}
            onChange={(e) => set("khrRate", Number(e.target.value))}
            className={inputCls}
          />
        </Field>
      </Card>

      <Card title="ទំនាក់ទំនង · Contact">
        <BiField label="អាសយដ្ឋាន" value={info.address} onChange={(v) => set("address", v)} />
        <BiField label="ម៉ោងបើក" value={info.hours} onChange={(v) => set("hours", v)} />
        <div className="grid sm:grid-cols-2 gap-3">
          <Field label="លេខទូរស័ព្ទ · Phone">
            <TextInput
              value={info.phone}
              onChange={(v) =>
                onChange({ ...info, phone: v, phoneHref: `tel:${v.replace(/[^+\d]/g, "")}` })
              }
            />
          </Field>
          <Field label="Telegram (username ឬ +855...)" hint="ការកម្ម៉ង់ផ្ញើទៅគណនីនេះ">
            <TextInput value={info.telegramHandle} onChange={(v) => set("telegramHandle", v)} />
          </Field>
        </div>
        <Field label="Google Maps link">
          <TextInput value={info.mapUrl} onChange={(v) => set("mapUrl", v)} />
        </Field>
      </Card>

      <Card title="បណ្តាញសង្គម · Social">
        <div className="grid sm:grid-cols-3 gap-3">
          <Field label="Facebook">
            <TextInput
              value={info.social.facebook}
              onChange={(v) => set("social", { ...info.social, facebook: v })}
            />
          </Field>
          <Field label="Instagram">
            <TextInput
              value={info.social.instagram}
              onChange={(v) => set("social", { ...info.social, instagram: v })}
            />
          </Field>
          <Field label="Telegram channel">
            <TextInput
              value={info.social.telegramChannel}
              onChange={(v) => set("social", { ...info.social, telegramChannel: v })}
            />
          </Field>
        </div>
      </Card>
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * Main panel
 * ------------------------------------------------------------------------- */

export function AdminPanel() {
  const [password, setPassword] = useState<string | null>(() =>
    sessionStorage.getItem(PW_KEY)
  );
  const [saved, setSaved] = useState<SiteData>(getCurrentSiteData);
  const [draft, setDraft] = useState<SiteData>(getCurrentSiteData);
  const [tab, setTab] = useState<Tab>("menu");
  const [selectedIdx, setSelectedIdx] = useState(0);
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState<Toast>(null);
  const [confirmReset, setConfirmReset] = useState(false);

  const dirty = useMemo(() => JSON.stringify(saved) !== JSON.stringify(draft), [saved, draft]);

  useEffect(() => {
    document.title = "Admin · " + (draft.info.name.en || "Bopha Kitchen");
  }, [draft.info.name.en]);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 3500);
    return () => clearTimeout(t);
  }, [toast]);

  useEffect(() => {
    const warn = (e: BeforeUnloadEvent) => {
      if (dirty) e.preventDefault();
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  if (!password) return <LoginScreen onLogin={setPassword} />;

  const showError = (text: string) => setToast({ kind: "error", text });

  function logout() {
    sessionStorage.removeItem(PW_KEY);
    setPassword(null);
  }

  async function save() {
    if (!password) return;
    setSaving(true);
    try {
      const { data } = await api<{ data: SiteData }>("/api/admin/site-data", password, {
        method: "PUT",
        body: JSON.stringify(draft),
      });
      applySiteData(data);
      setSaved(data);
      setDraft(structuredClone(data));
      setToast({ kind: "ok", text: "បានរក្សាទុក! គេហទំព័របានធ្វើបច្ចុប្បន្នភាព · Saved" });
    } catch (e) {
      const msg = e instanceof Error ? e.message : "Save failed";
      if (msg.includes("Wrong admin password")) logout();
      showError(msg);
    } finally {
      setSaving(false);
    }
  }

  async function resetDefaults() {
    if (!password) return;
    setConfirmReset(false);
    try {
      const { data } = await api<{ data: SiteData }>("/api/admin/reset", password, {
        method: "POST",
      });
      applySiteData(data);
      setSaved(data);
      setDraft(structuredClone(data));
      setSelectedIdx(0);
      setToast({ kind: "ok", text: "បានស្តារទិន្នន័យដើមវិញ · Restored defaults" });
    } catch (e) {
      showError(e instanceof Error ? e.message : "Reset failed");
    }
  }

  const items = draft.items;
  const selected = items[selectedIdx];

  function updateItem(idx: number, next: MenuItem) {
    setDraft((d) => ({ ...d, items: d.items.map((it, i) => (i === idx ? next : it)) }));
  }

  function moveItem(idx: number, dir: -1 | 1) {
    const to = idx + dir;
    if (to < 0 || to >= items.length) return;
    setDraft((d) => {
      const arr = [...d.items];
      [arr[idx], arr[to]] = [arr[to], arr[idx]];
      return { ...d, items: arr };
    });
    if (selectedIdx === idx) setSelectedIdx(to);
    else if (selectedIdx === to) setSelectedIdx(idx);
  }

  function addItem() {
    let id = "new-item";
    let n = 1;
    while (items.some((it) => it.id === id)) id = `new-item-${++n}`;
    const fresh: MenuItem = {
      id,
      category: "food",
      name: { en: "New dish", km: "មុខម្ហូបថ្មី" },
      description: { en: "", km: "" },
      priceUsd: 0,
      image: null,
      spiceLevel: "none",
      dietary: [],
      serves: "1 person",
      soldOut: false,
    };
    setDraft((d) => ({ ...d, items: [...d.items, fresh] }));
    setSelectedIdx(items.length);
    setTab("menu");
  }

  function deleteItem(idx: number) {
    setDraft((d) => ({ ...d, items: d.items.filter((_, i) => i !== idx) }));
    setSelectedIdx((s) => Math.max(0, Math.min(s, items.length - 2)));
  }

  return (
    <div className="min-h-screen bg-[#F7F8F6] text-[#161B18] font-khmer">
      {/* Top bar */}
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur border-b border-[#E3E7E2]">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="text-[11px] uppercase tracking-wider text-[#B45309] font-semibold">Admin</p>
            <p className="font-display font-semibold text-[#133A2C] truncate">
              {draft.info.name.km || draft.info.name.en}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <a
              href="/"
              target="_blank"
              rel="noreferrer"
              className="hidden sm:inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm text-[#526058] hover:text-[#133A2C]"
            >
              <ExternalLink className="w-4 h-4" /> មើលគេហទំព័រ
            </a>
            {dirty && (
              <button
                type="button"
                onClick={() => setDraft(structuredClone(saved))}
                className="hidden sm:inline-flex items-center gap-1.5 rounded-lg border border-[#D5DBD4] px-3 py-2 text-sm text-[#526058] hover:bg-[#F1F4F0]"
              >
                <RotateCcw className="w-4 h-4" /> បោះបង់
              </button>
            )}
            <button
              type="button"
              onClick={save}
              disabled={!dirty || saving}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#133A2C] text-white px-4 py-2 text-sm font-semibold hover:bg-[#0E2C21] disabled:opacity-40"
            >
              {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
              {dirty ? "រក្សាទុក" : "បានរក្សាទុក"}
            </button>
            <button
              type="button"
              onClick={logout}
              title="Log out"
              aria-label="Log out"
              className="rounded-lg p-2 text-[#526058] hover:text-[#133A2C] hover:bg-[#F1F4F0]"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
        <div className="max-w-6xl mx-auto px-4 sm:px-6 flex gap-6 text-sm">
          {(
            [
              ["menu", "មុខម្ហូប និងតម្លៃ", UtensilsCrossed],
              ["stock", "ស្តុក", Package],
              ["info", "ព័ត៌មានហាង", Store],
            ] as const
          ).map(([key, label, Icon]) => (
            <button
              key={key}
              type="button"
              onClick={() => setTab(key)}
              className={`inline-flex items-center gap-1.5 py-2.5 border-b-2 ${
                tab === key
                  ? "border-[#133A2C] text-[#133A2C] font-semibold"
                  : "border-transparent text-[#526058] hover:text-[#161B18]"
              }`}
            >
              <Icon className="w-4 h-4" /> {label}
            </button>
          ))}
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-4 sm:px-6 py-6">
        {tab === "menu" ? (
          <div className="grid lg:grid-cols-[minmax(0,380px)_1fr] gap-6 items-start">
            {/* Item list with quick price + sold-out editing */}
            <div className="bg-white rounded-2xl border border-[#E3E7E2] overflow-hidden lg:sticky lg:top-28">
              <div className="flex items-center justify-between px-4 py-3 border-b border-[#E3E7E2]">
                <p className="text-sm font-semibold">
                  មុខម្ហូប <span className="text-[#6B776F] font-normal">({items.length})</span>
                </p>
                <button
                  type="button"
                  onClick={addItem}
                  className="inline-flex items-center gap-1 rounded-lg bg-[#B45309] text-white px-3 py-1.5 text-xs font-semibold hover:bg-[#9A4708]"
                >
                  <Plus className="w-3.5 h-3.5" /> បន្ថែម
                </button>
              </div>
              <ul className="divide-y divide-[#EEF1ED] max-h-[70vh] overflow-y-auto">
                {items.map((it, idx) => (
                  <li
                    key={idx}
                    className={`flex items-center gap-2 px-3 py-2.5 cursor-pointer ${
                      idx === selectedIdx ? "bg-[#EEF4EF]" : "hover:bg-[#F7F8F6]"
                    }`}
                    onClick={() => setSelectedIdx(idx)}
                  >
                    <div className="flex flex-col">
                      <button
                        type="button"
                        aria-label="Move up"
                        disabled={idx === 0}
                        onClick={(e) => {
                          e.stopPropagation();
                          moveItem(idx, -1);
                        }}
                        className="p-0.5 text-[#8A968E] hover:text-[#133A2C] disabled:opacity-25"
                      >
                        <ArrowUp className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        aria-label="Move down"
                        disabled={idx === items.length - 1}
                        onClick={(e) => {
                          e.stopPropagation();
                          moveItem(idx, 1);
                        }}
                        className="p-0.5 text-[#8A968E] hover:text-[#133A2C] disabled:opacity-25"
                      >
                        <ArrowDown className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-medium truncate">{it.name.km || it.name.en}</p>
                      <p className="text-[11px] text-[#6B776F] truncate">
                        {it.name.en}
                        {it.soldOut && <span className="text-[#B42318]"> · អស់</span>}
                      </p>
                    </div>
                    <div
                      className="flex items-center gap-2"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <div className="relative">
                        <span className="absolute left-2 top-1/2 -translate-y-1/2 text-xs text-[#6B776F]">
                          $
                        </span>
                        <input
                          type="number"
                          min={0}
                          step="0.05"
                          aria-label={`Price of ${it.name.en}`}
                          value={it.priceUsd}
                          onChange={(e) =>
                            updateItem(idx, {
                              ...it,
                              priceUsd: e.target.value === "" ? 0 : Number(e.target.value),
                            })
                          }
                          className="w-20 rounded-md border border-[#D5DBD4] pl-5 pr-1 py-1 text-sm text-right focus:outline-none focus:ring-2 focus:ring-[#133A2C]/30"
                        />
                      </div>
                      <Toggle
                        checked={it.soldOut}
                        onChange={(v) => updateItem(idx, { ...it, soldOut: v })}
                        label={`Sold out: ${it.name.en}`}
                      />
                    </div>
                  </li>
                ))}
              </ul>
              <p className="px-4 py-2 text-[11px] text-[#6B776F] border-t border-[#E3E7E2]">
                ប៊ូតុងក្រហម = អស់ពីស្តុក · ចុចលើមុខម្ហូបដើម្បីកែលម្អិត
              </p>
            </div>

            {/* Detail editor */}
            {selected ? (
              <ItemEditor
                item={selected}
                khrRate={draft.info.khrRate}
                password={password}
                onChange={(next) => updateItem(selectedIdx, next)}
                onDelete={() => deleteItem(selectedIdx)}
                onError={showError}
              />
            ) : (
              <div className="bg-white rounded-2xl border border-dashed border-[#D5DBD4] p-10 text-center text-sm text-[#526058]">
                មិនទាន់មានមុខម្ហូប — ចុច «បន្ថែម» ដើម្បីចាប់ផ្តើម
              </div>
            )}
          </div>
        ) : tab === "stock" ? (
          <StockManager items={saved.items} password={password} onToast={setToast} />
        ) : (
          <div className="max-w-3xl">
            <InfoEditor
              info={draft.info}
              onChange={(info) => setDraft((d) => ({ ...d, info }))}
              password={password}
              onError={showError}
            />
            <div className="mt-4">
              <ChangePasswordCard
                password={password}
                onChanged={(pw) => {
                  sessionStorage.setItem(PW_KEY, pw);
                  setPassword(pw);
                }}
                onToast={setToast}
              />
            </div>
            <div className="mt-8 pt-6 border-t border-[#E3E7E2] flex items-center justify-between gap-3 flex-wrap">
              <p className="text-xs text-[#6B776F]">
                ស្តារមុខម្ហូប និងព័ត៌មានទាំងអស់ទៅជាទិន្នន័យដើម (src/data/menu.js)
              </p>
              {confirmReset ? (
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={resetDefaults}
                    className="rounded-lg bg-[#B42318] text-white px-3 py-2 text-sm font-semibold"
                  >
                    បាទ/ចាស ស្តារ
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmReset(false)}
                    className="rounded-lg border border-[#D5DBD4] px-3 py-2 text-sm"
                  >
                    បោះបង់
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmReset(true)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[#D5DBD4] px-3 py-2 text-sm text-[#526058] hover:bg-[#F1F4F0]"
                >
                  <RotateCcw className="w-4 h-4" /> ស្តារទិន្នន័យដើម
                </button>
              )}
            </div>
          </div>
        )}
      </main>

      {toast && (
        <div
          role="status"
          className={`fixed bottom-5 left-1/2 -translate-x-1/2 z-50 inline-flex items-center gap-2 rounded-xl px-4 py-3 text-sm font-medium shadow-lg ${
            toast.kind === "ok" ? "bg-[#133A2C] text-white" : "bg-[#B42318] text-white"
          }`}
        >
          {toast.kind === "ok" && <Check className="w-4 h-4" />}
          {toast.text}
        </div>
      )}
    </div>
  );
}

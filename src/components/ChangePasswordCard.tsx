import { useEffect, useState, type FormEvent } from "react";
import { Eye, EyeOff, KeyRound, Loader2 } from "lucide-react";
import { api } from "../utils/adminApi";

const inputCls =
  "w-full rounded-lg border border-[#D5DBD4] bg-white px-3 py-2 pr-10 text-sm text-[#161B18] focus:outline-none focus:ring-2 focus:ring-[#133A2C]/30 focus:border-[#133A2C]";

function PasswordField({
  label,
  value,
  onChange,
  autoComplete,
  show,
  onToggle,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  autoComplete: string;
  show: boolean;
  onToggle: () => void;
}) {
  return (
    <label className="block">
      <span className="block text-xs font-semibold text-[#2A332E] mb-1">{label}</span>
      <span className="relative block">
        <input
          type={show ? "text" : "password"}
          value={value}
          autoComplete={autoComplete}
          onChange={(e) => onChange(e.target.value)}
          className={inputCls}
        />
        <button
          type="button"
          onClick={onToggle}
          aria-label={show ? "Hide password" : "Show password"}
          className="absolute right-2 top-1/2 -translate-y-1/2 p-1 text-[#6B776F] hover:text-[#133A2C]"
        >
          {show ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
        </button>
      </span>
    </label>
  );
}

export function ChangePasswordCard({
  password,
  onChanged,
  onToast,
}: {
  password: string;
  /** Called with the new password so the session stays logged in. */
  onChanged: (newPassword: string) => void;
  onToast: (t: { kind: "ok" | "error"; text: string }) => void;
}) {
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [confirm, setConfirm] = useState("");
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [info, setInfo] = useState<{ source: string; minLength: number } | null>(null);

  useEffect(() => {
    api<{ source: string; minLength: number }>("/api/admin/password", password)
      .then(setInfo)
      .catch(() => setInfo(null));
  }, [password]);

  const minLength = info?.minLength ?? 6;
  const tooShort = next.length > 0 && next.length < minLength;
  const mismatch = confirm.length > 0 && next !== confirm;

  async function submit(e: FormEvent) {
    e.preventDefault();
    setError("");
    if (next.length < minLength) return setError(`ពាក្យសម្ងាត់ថ្មីត្រូវមានយ៉ាងតិច ${minLength} តួ`);
    if (next !== confirm) return setError("ពាក្យសម្ងាត់ថ្មីទាំងពីរមិនដូចគ្នា");
    setBusy(true);
    try {
      await api("/api/admin/password", password, {
        method: "POST",
        body: JSON.stringify({ currentPassword: current, newPassword: next }),
      });
      onChanged(next);
      setCurrent("");
      setNext("");
      setConfirm("");
      setInfo((i) => (i ? { ...i, source: "database" } : i));
      onToast({ kind: "ok", text: "🔑 បានប្តូរពាក្យសម្ងាត់ · Password changed" });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not change password");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="bg-white rounded-2xl border border-[#E3E7E2] p-5 space-y-4">
      <div>
        <h3 className="text-sm font-semibold text-[#133A2C] inline-flex items-center gap-1.5">
          <KeyRound className="w-4 h-4" /> ប្តូរពាក្យសម្ងាត់ · Change password
        </h3>
        <p className="text-xs text-[#6B776F] mt-1">
          {info?.source === "database"
            ? "កំពុងប្រើពាក្យសម្ងាត់ដែលបានប្តូរក្នុង Admin។"
            : "កំពុងប្រើពាក្យសម្ងាត់ពី .env (ADMIN_PASSWORD)។ ពេលប្តូរ ពាក្យសម្ងាត់ថ្មីនឹងជំនួសវា។"}
        </p>
      </div>
      <form onSubmit={submit} className="space-y-3">
        <PasswordField
          label="ពាក្យសម្ងាត់បច្ចុប្បន្ន · Current password"
          value={current}
          onChange={setCurrent}
          autoComplete="current-password"
          show={show}
          onToggle={() => setShow((s) => !s)}
        />
        <div className="grid sm:grid-cols-2 gap-3">
          <PasswordField
            label={`ពាក្យសម្ងាត់ថ្មី · New (យ៉ាងតិច ${minLength} តួ)`}
            value={next}
            onChange={setNext}
            autoComplete="new-password"
            show={show}
            onToggle={() => setShow((s) => !s)}
          />
          <PasswordField
            label="បញ្ជាក់ពាក្យសម្ងាត់ថ្មី · Confirm"
            value={confirm}
            onChange={setConfirm}
            autoComplete="new-password"
            show={show}
            onToggle={() => setShow((s) => !s)}
          />
        </div>
        {(error || tooShort || mismatch) && (
          <p className="text-sm text-[#B42318]">
            {error ||
              (tooShort ? `យ៉ាងតិច ${minLength} តួ` : "ពាក្យសម្ងាត់ថ្មីទាំងពីរមិនដូចគ្នា")}
          </p>
        )}
        <div className="flex items-center justify-between gap-3 flex-wrap">
          <p className="text-[11px] text-[#6B776F]">
            ភ្លេចពាក្យសម្ងាត់? ដំណើរការ <code>npm run admin:reset-password</code> ដើម្បីត្រឡប់ទៅ .env វិញ
          </p>
          <button
            type="submit"
            disabled={busy || !current || !next || !confirm || tooShort || mismatch}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#133A2C] text-white px-4 py-2 text-sm font-semibold hover:bg-[#0E2C21] disabled:opacity-40"
          >
            {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <KeyRound className="w-4 h-4" />}
            ប្តូរពាក្យសម្ងាត់
          </button>
        </div>
      </form>
    </section>
  );
}

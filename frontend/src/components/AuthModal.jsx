import { useMemo, useState } from "react";
import { getPasswordStrength } from "../lib/auth";
import Button from "./ui/Button";
import { INPUT_CLASS, TextField } from "./ui/Field";
import Modal from "./ui/Modal";

const DEMO_ADMIN = { email: "admin@example.com", password: "Admin123!" };

/**
 * Sleek glassmorphic Sign In / Create Account modal triggered from the TopNavbar
 * or when an unauthenticated guest initiates a protected booking/waitlist action.
 */
export default function AuthModal({
  open,
  initialMode = "login",
  loading = false,
  colorMode = "dark",
  subtitleOverride = "",
  onClose,
  onSubmit,
}) {
  const [mode, setMode] = useState(initialMode);
  const [form, setForm] = useState({ name: "", email: "", password: "" });
  const [showPassword, setShowPassword] = useState(false);
  const strength = useMemo(() => getPasswordStrength(form.password), [form.password]);
  const isSignup = mode === "signup";
  const isLight = colorMode === "light";

  if (!open) return null;

  const update = (field) => (e) => setForm({ ...form, [field]: e.target.value });

  const handleSubmit = async (e) => {
    e.preventDefault();
    await onSubmit(mode, form);
  };

  return (
    <Modal title="" onClose={onClose}>
      <div className="mb-4 text-center">
        <div className="mb-1.5 flex items-center justify-center gap-2">
          <span className="grid size-8 place-items-center rounded-xl bg-lime-400 text-xs font-black text-[#080d1a] shadow-sm">
            SP
          </span>
          <span className="font-display text-2xl font-black tracking-tight">
            <span className={isLight ? "text-slate-900" : "text-white"}>Stage</span>
            <span className="text-lime-400">Pass</span>
          </span>
        </div>
        <p className={`text-xs ${isLight ? "text-slate-600" : "text-slate-400"}`}>
          {subtitleOverride ||
            (isSignup
              ? "Create your account to lock seats & get instant QR passes."
              : "Sign in to reserve seats, unlock offers & manage bookings.")}
        </p>
      </div>

      {/* Segmented Sign In / Create Account Tabs */}
      <div
        className={`mb-5 grid grid-cols-2 rounded-full border p-1 ${
          isLight ? "border-slate-200 bg-slate-100" : "border-white/10 bg-white/5"
        }`}
        role="tablist"
      >
        {[
          ["login", "Sign In"],
          ["signup", "Create Account"],
        ].map(([value, label]) => (
          <button
            key={value}
            type="button"
            role="tab"
            aria-selected={mode === value}
            onClick={() => setMode(value)}
            className={`rounded-full py-2 text-xs font-bold transition ${
              mode === value
                ? "bg-lime-400 text-[#080d1a] shadow-xs"
                : isLight
                  ? "text-slate-600 hover:text-slate-900"
                  : "text-slate-400 hover:text-white"
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      <form onSubmit={handleSubmit} className="flex flex-col gap-3.5">
        {isSignup && (
          <TextField
            label="Full Name"
            type="text"
            placeholder="Your full name"
            required
            value={form.name}
            onChange={update("name")}
          />
        )}

        <TextField
          label="Email Address"
          type="email"
          placeholder="you@example.com"
          required
          value={form.email}
          onChange={update("email")}
        />

        <label
          className={`flex flex-col gap-1.5 text-[13px] font-semibold ${
            isLight ? "text-slate-800" : "text-slate-200"
          }`}
        >
          <span>Password</span>
          <div className="relative flex items-center">
            <input
              type={showPassword ? "text" : "password"}
              placeholder="Minimum 6 characters"
              required
              minLength={6}
              value={form.password}
              onChange={update("password")}
              className={`${INPUT_CLASS} pr-16`}
            />
            <button
              type="button"
              onClick={() => setShowPassword(!showPassword)}
              className={`absolute right-2.5 rounded-md border px-2 py-0.5 text-[11px] font-bold ${
                isLight
                  ? "border-slate-200 bg-slate-100 text-slate-700"
                  : "border-white/15 bg-white/10 text-slate-200"
              }`}
            >
              {showPassword ? "Hide" : "Show"}
            </button>
          </div>
          {isSignup && form.password && (
            <>
              <div
                className={`mt-0.5 h-1.5 overflow-hidden rounded-full ${
                  isLight ? "bg-slate-200" : "bg-white/10"
                }`}
              >
                <div
                  className="h-full transition-all"
                  style={{ width: `${strength.score}%`, background: strength.color }}
                />
              </div>
              <span className="text-[11px]" style={{ color: strength.color }}>
                Password strength: {strength.label}
              </span>
            </>
          )}
        </label>

        <Button type="submit" size="lg" disabled={loading} className="mt-1">
          {loading
            ? "Please wait..."
            : isSignup
              ? "Create Account & Continue →"
              : "Sign In to StagePass →"}
        </Button>
      </form>

      <div className="mt-4 text-center text-xs">
        <button
          type="button"
          onClick={() => {
            setMode("login");
            setForm({ name: "", ...DEMO_ADMIN });
          }}
          className={`font-mono transition hover:underline ${
            isLight ? "text-slate-600 hover:text-lime-700" : "text-slate-400 hover:text-lime-300"
          }`}
        >
          Demo Admin: {DEMO_ADMIN.email} / {DEMO_ADMIN.password} (Auto-fill)
        </button>
      </div>
    </Modal>
  );
}

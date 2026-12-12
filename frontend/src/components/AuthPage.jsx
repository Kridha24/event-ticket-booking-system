import { useMemo, useState } from "react";
import { getPasswordStrength } from "../lib/auth";
import Button from "./ui/Button";
import { INPUT_CLASS, TextField } from "./ui/Field";

const DEMO_ADMIN = { email: "admin@example.com", password: "Admin123!" };

const FEATURES = [
  "Instant scannable QR entry passes in My Bookings",
  "Use code WELCOME20 at checkout for 20% instant off",
  "One-click cancellation with automatic seat restoration",
];

/**
 * Full-page split auth portal (marketing showcase + sign-up/sign-in card).
 * Adapts cleanly to both Dark (stadium backdrop) and Light (airy pastel + white card) themes.
 */
export default function AuthPage({
  initialMode = "signup",
  loading,
  colorMode = "dark",
  onToggleColorMode,
  onSubmit,
  onBack,
}) {
  const [mode, setMode] = useState(initialMode);
  const [form, setForm] = useState({ name: "", email: "", password: "" });
  const [showPassword, setShowPassword] = useState(false);
  const strength = useMemo(() => getPasswordStrength(form.password), [form.password]);
  const isSignup = mode === "signup";
  const isLight = colorMode === "light";

  const update = (field) => (e) => setForm({ ...form, [field]: e.target.value });

  const handleSubmit = async (e) => {
    e.preventDefault();
    await onSubmit(mode, form);
  };

  return (
    <div
      className={`relative grid min-h-screen animate-fade-up items-center gap-9 px-5 py-12 lg:grid-cols-[1.15fr_0.85fr] lg:px-16 lg:py-12 ${
        isLight
          ? "bg-linear-to-br from-slate-50 via-indigo-50/75 to-fuchsia-50/65 text-slate-900"
          : "bg-[linear-gradient(95deg,rgb(6_10_22/0.82)_0%,rgb(10_15_32/0.45)_55%,rgb(6_10_22/0.72)_100%),url('/auth-stadium.png')] bg-cover bg-center text-white"
      }`}
    >
      {onToggleColorMode && (
        <button
          type="button"
          onClick={onToggleColorMode}
          aria-label="Toggle color theme"
          className={`fixed top-4 right-5 z-50 inline-flex items-center gap-2 rounded-full border px-3.5 py-1.5 text-xs font-bold shadow-md backdrop-blur-md transition hover:-translate-y-0.5 ${
            isLight
              ? "border-slate-200 bg-white/90 text-slate-800 hover:bg-white"
              : "border-white/20 bg-slate-900/75 text-slate-100 hover:bg-slate-900"
          }`}
        >
          <span>{isLight ? "☀️ Light" : "🌙 Dark"}</span>
          <span className="rounded-full bg-linear-to-r from-indigo-500 to-fuchsia-500 px-2 py-0.5 text-[10px] font-extrabold text-white">
            Switch
          </span>
        </button>
      )}

      <section className="flex flex-col justify-center gap-4 text-left">
        <span
          className={`w-fit rounded-full border px-3.5 py-1.5 text-xs font-bold tracking-wider backdrop-blur-md ${
            isLight
              ? "border-indigo-200 bg-white/90 text-indigo-700 shadow-xs"
              : "border-white/20 bg-slate-900/65 text-slate-200"
          }`}
        >
          LIVE INVENTORY · ZERO OVERBOOKING
        </span>
        <h1
          className={`font-display max-w-xl text-4xl leading-tight font-extrabold lg:text-[44px] ${
            isLight
              ? "text-slate-900"
              : "text-white [text-shadow:0_6px_28px_rgb(0_0_0/0.65)]"
          }`}
        >
          Your front-row pass to concerts, summits &amp; live comedy.
        </h1>
        <p
          className={`max-w-lg text-[15px] ${
            isLight
              ? "text-slate-600"
              : "text-slate-200 [text-shadow:0_2px_12px_rgb(0_0_0/0.7)]"
          }`}
        >
          Reserve verified seats in seconds with row-level inventory locks, instant promo
          discounts, and scannable digital QR tickets.
        </p>
        <ul className="mt-2 flex flex-wrap gap-2.5">
          {FEATURES.map((text) => (
            <li
              key={text}
              className={`flex items-center gap-2.5 rounded-full border px-3.5 py-2 text-xs font-semibold backdrop-blur-md ${
                isLight
                  ? "border-slate-200/90 bg-white/85 text-slate-800 shadow-sm"
                  : "border-white/20 bg-slate-900/70 text-slate-50 shadow-lg"
              }`}
            >
              <span className="size-2 shrink-0 rounded-full bg-pink-500" />
              {text}
            </li>
          ))}
        </ul>
      </section>

      <section className="flex justify-center lg:justify-end">
        <div
          className={`w-full max-w-[420px] rounded-[22px] border p-7 text-left backdrop-blur-xl ${
            isLight
              ? "border-slate-200/90 bg-white/95 text-slate-900 shadow-[0_20px_50px_rgb(15_23_42/0.1)]"
              : "border-white/20 bg-[rgb(20_26_46/0.68)] text-white shadow-[0_24px_60px_rgb(0_0_0/0.65),inset_0_1px_0_rgb(255_255_255/0.18)]"
          }`}
        >
          {onBack && (
            <Button variant="ghost" size="sm" className="mb-4" onClick={onBack}>
              ← Back to Events
            </Button>
          )}

          <h2 className="font-display mb-1.5 text-[26px] font-bold">
            {isSignup ? "Create your StagePass account" : "Welcome back"}
          </h2>
          <p className={`text-[13px] ${isLight ? "text-slate-600" : "text-slate-400"}`}>
            {isSignup
              ? "Join in seconds and book your first live show."
              : "Sign in to manage your bookings or hosted events."}
          </p>

          <div
            className={`mt-4 mb-5 grid grid-cols-2 rounded-xl border p-1 ${
              isLight ? "border-slate-200 bg-slate-100" : "border-white/10 bg-white/8"
            }`}
            role="tablist"
          >
            {[
              ["signup", "Create Account"],
              ["login", "Sign In"],
            ].map(([value, label]) => (
              <button
                key={value}
                type="button"
                role="tab"
                aria-selected={mode === value}
                onClick={() => setMode(value)}
                className={`rounded-[9px] p-2 text-[13px] font-bold transition ${
                  mode === value
                    ? isLight
                      ? "bg-white text-indigo-700 shadow-sm"
                      : "bg-white/20 text-white shadow-md"
                    : isLight
                      ? "text-slate-600 hover:text-slate-900"
                      : "text-slate-400 hover:text-white"
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <form onSubmit={handleSubmit} className="flex flex-col gap-4">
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
                  className={`absolute right-2.5 text-xs font-bold ${
                    isLight ? "text-indigo-600" : "text-purple-400"
                  }`}
                >
                  {showPassword ? "Hide" : "Show"}
                </button>
              </div>
              {isSignup && form.password && (
                <>
                  <div
                    className={`mt-1 h-1.5 overflow-hidden rounded-full ${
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

            <Button type="submit" size="lg" disabled={loading}>
              {loading
                ? "Please wait..."
                : isSignup
                  ? "Create Account & Continue →"
                  : "Sign In to StagePass →"}
            </Button>
          </form>

          <div
            className={`mt-5 flex items-center justify-between gap-2.5 rounded-xl border px-3.5 py-3 text-xs ${
              isLight
                ? "border-slate-200 bg-slate-50 text-slate-800"
                : "border-white/15 bg-white/5 text-white"
            }`}
          >
            <div>
              <strong className="block">Evaluator Admin Access</strong>
              <span className={isLight ? "text-slate-600" : "text-slate-400"}>
                {DEMO_ADMIN.email} / {DEMO_ADMIN.password}
              </span>
            </div>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => {
                setMode("login");
                setForm({ name: "", ...DEMO_ADMIN });
              }}
            >
              Auto-fill
            </Button>
          </div>
        </div>
      </section>
    </div>
  );
}

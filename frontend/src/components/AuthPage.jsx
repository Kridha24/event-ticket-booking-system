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
 * Owns its own form state; delegates the network call to `onSubmit`.
 */
export default function AuthPage({ initialMode = "signup", loading, onSubmit, onBack }) {
  const [mode, setMode] = useState(initialMode);
  const [form, setForm] = useState({ name: "", email: "", password: "" });
  const [showPassword, setShowPassword] = useState(false);
  const strength = useMemo(() => getPasswordStrength(form.password), [form.password]);
  const isSignup = mode === "signup";

  const update = (field) => (e) => setForm({ ...form, [field]: e.target.value });

  const handleSubmit = async (e) => {
    e.preventDefault();
    await onSubmit(mode, form);
  };

  return (
    <div className="grid min-h-screen animate-fade-up items-center gap-9 bg-[linear-gradient(95deg,rgb(6_10_22/0.82)_0%,rgb(10_15_32/0.45)_55%,rgb(6_10_22/0.72)_100%),url('/auth-stadium.png')] bg-cover bg-center px-5 py-8 lg:grid-cols-[1.15fr_0.85fr] lg:px-16 lg:py-12">
      <section className="flex flex-col justify-center gap-4 text-left">
        <span className="w-fit rounded-full border border-white/20 bg-slate-900/65 px-3.5 py-1.5 text-xs font-bold tracking-wider text-slate-200 backdrop-blur-md">
          LIVE INVENTORY · ZERO OVERBOOKING
        </span>
        <h1 className="max-w-xl text-4xl leading-tight font-extrabold text-white [text-shadow:0_6px_28px_rgb(0_0_0/0.65)] lg:text-[44px]">
          Your front-row pass to concerts, summits &amp; live comedy.
        </h1>
        <p className="max-w-lg text-[15px] text-slate-200 [text-shadow:0_2px_12px_rgb(0_0_0/0.7)]">
          Reserve verified seats in seconds with row-level inventory locks, instant promo
          discounts, and scannable digital QR tickets.
        </p>
        <ul className="mt-2 flex flex-wrap gap-2.5">
          {FEATURES.map((text) => (
            <li
              key={text}
              className="flex items-center gap-2.5 rounded-full border border-white/20 bg-slate-900/70 px-3.5 py-2 text-xs font-semibold text-slate-50 shadow-lg backdrop-blur-md"
            >
              <span className="size-2 shrink-0 rounded-full bg-pink-400" />
              {text}
            </li>
          ))}
        </ul>
      </section>

      <section className="flex justify-center lg:justify-end">
        <div className="w-full max-w-[420px] rounded-[22px] border border-white/20 bg-[rgb(20_26_46/0.62)] p-7 text-left shadow-[0_24px_60px_rgb(0_0_0/0.65),inset_0_1px_0_rgb(255_255_255/0.18)] backdrop-blur-xl">
          {onBack && (
            <Button variant="ghost" size="sm" className="mb-4" onClick={onBack}>
              ← Back to Events
            </Button>
          )}

          <h2 className="mb-1.5 text-[26px] font-bold">
            {isSignup ? "Create your StagePass account" : "Welcome back"}
          </h2>
          <p className="text-[13px] text-slate-400">
            {isSignup
              ? "Join in seconds and book your first live show."
              : "Sign in to manage your bookings or hosted events."}
          </p>

          <div className="mt-4 mb-5 grid grid-cols-2 rounded-xl border border-white/10 bg-white/8 p-1" role="tablist">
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
                  mode === value ? "bg-white/20 text-white shadow-md" : "text-slate-400"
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

            <label className="flex flex-col gap-1.5 text-[13px] font-semibold text-slate-200">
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
                  className="absolute right-2.5 text-xs font-bold text-purple-400"
                >
                  {showPassword ? "Hide" : "Show"}
                </button>
              </div>
              {isSignup && form.password && (
                <>
                  <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-white/10">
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

          <div className="mt-5 flex items-center justify-between gap-2.5 rounded-xl border border-white/15 bg-white/5 px-3.5 py-3 text-xs">
            <div>
              <strong className="block">Evaluator Admin Access</strong>
              <span className="text-slate-400">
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

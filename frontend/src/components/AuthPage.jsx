import { useEffect, useMemo, useState } from "react";
import { getPasswordStrength } from "../lib/auth";
import HolographicVipPass from "./HolographicVipPass";
import Button from "./ui/Button";
import { INPUT_CLASS, TextField } from "./ui/Field";

const FEATURES = [
  { icon: "▣", label: "Instant QR Gate passes" },
  { icon: "🔒", label: "Row-level inventory locks" },
  { icon: "↺", label: "1-click cancellation" },
];

/**
 * Full-screen 50/50 split-screen 3D stage showcase & glassmorphic auth portal
 * with full Dark & Light theme parity.
 */
export default function AuthPage({
  initialMode = "login",
  loading,
  colorMode = "dark",
  googleClientId = import.meta.env.VITE_GOOGLE_CLIENT_ID || "",
  onToggleColorMode,
  onGoogleLogin,
  onSubmit,
  onBack,
}) {
  const [mode, setMode] = useState(initialMode);
  const [form, setForm] = useState({ name: "", email: "", password: "" });
  const [showPassword, setShowPassword] = useState(false);
  const [helperMsg, setHelperMsg] = useState("");
  const strength = useMemo(() => getPasswordStrength(form.password), [form.password]);
  const isSignup = mode === "signup";
  const isLight = colorMode === "light";

  useEffect(() => {
    if (!googleClientId || !onGoogleLogin || typeof window === "undefined") return undefined;
    if (window.google?.accounts?.id) {
      window.google.accounts.id.initialize({
        client_id: googleClientId,
        callback: (resp) => {
          if (resp?.credential) onGoogleLogin(resp.credential);
        },
      });
      return undefined;
    }
    const scriptId = "google-gsi-client";
    if (!document.getElementById(scriptId)) {
      const s = document.createElement("script");
      s.id = scriptId;
      s.src = "https://accounts.google.com/gsi/client";
      s.async = true;
      s.defer = true;
      s.onload = () => {
        window.google?.accounts?.id?.initialize({
          client_id: googleClientId,
          callback: (resp) => {
            if (resp?.credential) onGoogleLogin(resp.credential);
          },
        });
      };
      document.head.appendChild(s);
    }
    return undefined;
  }, [googleClientId, onGoogleLogin]);

  const update = (field) => (e) => setForm({ ...form, [field]: e.target.value });

  const handleSubmit = async (e) => {
    e.preventDefault();
    setHelperMsg("");
    await onSubmit(mode, form);
  };

  return (
    <div
      className={`grid min-h-screen animate-fade-up lg:grid-cols-2 ${
        isLight ? "bg-[#f8fafc] text-slate-900" : "bg-[#070912] text-white"
      }`}
    >
      {/* LEFT PANEL: 3D Concert Stage + Floating Holographic VIP Pass */}
      <section
        className={`relative flex flex-col justify-between overflow-hidden px-6 py-10 sm:px-10 lg:border-r lg:px-12 lg:py-10 ${
          isLight
            ? "border-slate-200 bg-[linear-gradient(180deg,rgb(241_245_249/0.42)_0%,rgb(248_250_252/0.68)_54%,rgb(248_250_252/0.95)_84%,#f8fafc_100%),url('/auth-stadium.jpg')] bg-cover bg-center"
            : "border-white/10 bg-[linear-gradient(180deg,rgb(7_9_18/0.12)_0%,rgb(7_9_18/0.4)_56%,rgb(7_9_18/0.92)_85%,#070912_100%),url('/auth-stadium.jpg')] bg-cover bg-center"
        }`}
      >

        {/* Centerpiece 3D Ticket Pass */}
        <div className="relative z-10 my-auto py-4">
          <HolographicVipPass isLight={isLight} />
        </div>

        {/* Bottom Copy, Status Pills & Feature Chips */}
        <div className="relative z-10 flex flex-col gap-4 text-left">
          <div className="flex flex-wrap items-center gap-2">
            <span
              className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-[10px] font-extrabold tracking-wider uppercase backdrop-blur-md ${
                isLight
                  ? "border-pink-200 bg-white/90 text-pink-700 shadow-xs"
                  : "border-white/20 bg-slate-900/75 text-slate-200"
              }`}
            >
              <span className="size-1.5 rounded-full bg-pink-500" />
              LIVE INVENTORY · ZERO OVERBOOKING
            </span>
            <span
              className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-[10px] font-extrabold tracking-wider uppercase backdrop-blur-md ${
                isLight
                  ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                  : "border-emerald-400/35 bg-emerald-500/15 text-emerald-300"
              }`}
            >
              SEATS AVAILABLE: 42 / 500
            </span>
          </div>

          <h1
            className={`font-display max-w-xl text-3xl leading-tight font-black tracking-tight sm:text-4xl ${
              isLight ? "text-slate-900" : "text-white"
            }`}
          >
            Your front-row pass to concerts, summits &amp; live comedy.
          </h1>

          <p
            className={`max-w-lg text-sm leading-relaxed ${
              isLight ? "text-slate-600" : "text-slate-300"
            }`}
          >
            Secure real-time seat locks, instant smart promo discounts, and scannable VIP digital
            gate passes.
          </p>

          <ul className="mt-1 flex flex-wrap gap-2">
            {FEATURES.map(({ icon, label }) => (
              <li
                key={label}
                className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold backdrop-blur-md ${
                  isLight
                    ? "border-slate-200 bg-white/90 text-slate-700 shadow-xs"
                    : "border-white/15 bg-slate-900/80 text-slate-200"
                }`}
              >
                <span aria-hidden="true" className="text-[11px] opacity-80">
                  {icon}
                </span>
                {label}
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* RIGHT PANEL: Top Utility Bar + Centered Glassmorphic Auth Card */}
      <section
        className={`relative flex flex-col justify-between px-6 py-6 sm:px-10 ${
          isLight
            ? "bg-linear-to-br from-[#f8fafc] via-[#f1f5f9] to-[#eef2ff]"
            : "bg-linear-to-br from-[#090c17] via-[#0e1222] to-[#161229]"
        }`}
      >
        {/* Top-right utility bar */}
        <div className="flex items-center justify-end gap-4 text-xs font-semibold">
          {onToggleColorMode && (
            <button
              type="button"
              aria-label="Toggle color theme"
              onClick={onToggleColorMode}
              className={`inline-flex items-center gap-1 rounded-full border p-1 backdrop-blur-md transition ${
                isLight ? "border-slate-200 bg-white shadow-xs" : "border-white/15 bg-white/5"
              }`}
            >
              <span
                className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold transition ${
                  !isLight ? "bg-white/15 text-white" : "text-slate-600"
                }`}
              >
                🌙 Dark
              </span>
              <span
                className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold transition ${
                  isLight ? "dark-surface bg-slate-900 text-white" : "text-slate-400"
                }`}
              >
                ☀️ Light
              </span>
            </button>
          )}
          <button
            type="button"
            onClick={() => setHelperMsg("Sign in or create an account to browse live events.")}
            className={isLight ? "text-slate-600 hover:text-slate-900" : "text-slate-400 hover:text-white"}
          >
            Explore Events
          </button>
          <button
            type="button"
            onClick={() => setHelperMsg("Need help? Create a new account or contact StagePass support.")}
            className={isLight ? "text-slate-600 hover:text-slate-900" : "text-slate-400 hover:text-white"}
          >
            Help
          </button>
        </div>

        {/* Centered Glassmorphic Card */}
        <div className="my-auto flex justify-center py-6">
          <div
            className={`w-full max-w-[420px] rounded-[24px] border p-7 text-left backdrop-blur-xl ${
              isLight
                ? "border-slate-200/90 bg-white/95 text-slate-900 shadow-[0_24px_60px_rgb(15_23_42/0.09)]"
                : "border-white/15 bg-[rgb(19_23_38/0.78)] text-white shadow-[0_24px_64px_rgb(0_0_0/0.65),inset_0_1px_0_rgb(255_255_255/0.14)]"
            }`}
          >
            {onBack && (
              <Button variant="ghost" size="sm" className="mb-3" onClick={onBack}>
                ← Back to Events
              </Button>
            )}

            {/* Centered Brand Header */}
            <div className="mb-5 text-center">
              <div className="mb-1.5 flex items-center justify-center gap-2">
                <svg
                  aria-hidden="true"
                  viewBox="0 0 36 28"
                  className="h-7 w-8 -rotate-12 drop-shadow-[0_4px_12px_rgb(217_70_239/0.45)]"
                >
                  <defs>
                    <linearGradient id="sp-ticket-logo" x1="0" y1="0" x2="1" y2="1">
                      <stop offset="0%" stopColor="#38bdf8" />
                      <stop offset="50%" stopColor="#a855f7" />
                      <stop offset="100%" stopColor="#ec4899" />
                    </linearGradient>
                  </defs>
                  <path
                    d="M4 3h28a2 2 0 0 1 2 2v5.5a3.5 3.5 0 0 0 0 7V23a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2v-5.5a3.5 3.5 0 0 0 0-7V5a2 2 0 0 1 2-2Z"
                    fill="url(#sp-ticket-logo)"
                  />
                  <line
                    x1="23"
                    y1="5"
                    x2="23"
                    y2="23"
                    stroke="white"
                    strokeOpacity="0.45"
                    strokeDasharray="2.5 2.5"
                    strokeWidth="1.5"
                  />
                </svg>
                <span className="font-display text-2xl font-black tracking-tight">
                  <span className={isLight ? "text-slate-900" : "text-white"}>Stage</span>
                  <span className="bg-linear-to-r from-fuchsia-400 via-pink-400 to-purple-400 bg-clip-text text-transparent">
                    Pass
                  </span>
                </span>
              </div>
              <p className={`text-xs ${isLight ? "text-slate-600" : "text-slate-400"}`}>
                {isSignup
                  ? "Create your account to reserve verified seats."
                  : "Sign in to manage your bookings or hosted events."}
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
                      ? isLight
                        ? "bg-white text-indigo-700 shadow-sm"
                        : "bg-white/15 text-white shadow-sm"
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

              <label
                className={`flex flex-col gap-1.5 text-[13px] font-semibold ${
                  isLight ? "text-slate-800" : "text-slate-200"
                }`}
              >
                <span>Email Address</span>
                <div className="relative flex items-center">
                  <span aria-hidden="true" className="pointer-events-none absolute left-3 text-xs opacity-60">
                    ✉
                  </span>
                  <input
                    type="email"
                    placeholder="you@example.com"
                    required
                    value={form.email}
                    onChange={update("email")}
                    className={`${INPUT_CLASS} pl-8`}
                  />
                </div>
              </label>

              <label
                className={`flex flex-col gap-1.5 text-[13px] font-semibold ${
                  isLight ? "text-slate-800" : "text-slate-200"
                }`}
              >
                <span>Password</span>
                <div className="relative flex items-center">
                  <span aria-hidden="true" className="pointer-events-none absolute left-3 text-xs opacity-60">
                    🔒
                  </span>
                  <input
                    type={showPassword ? "text" : "password"}
                    placeholder="••••••••"
                    required
                    minLength={6}
                    value={form.password}
                    onChange={update("password")}
                    className={`${INPUT_CLASS} pr-16 pl-8`}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className={`absolute right-2.5 rounded-md border px-2 py-0.5 text-[11px] font-bold ${
                      isLight
                        ? "border-slate-200 bg-slate-100 text-indigo-700"
                        : "border-white/15 bg-white/10 text-slate-200"
                    }`}
                  >
                    {showPassword ? "Hide" : "Show"}
                  </button>
                </div>
                <span className={`text-[11px] ${isLight ? "text-slate-500" : "text-slate-400"}`}>
                  Minimum 6 characters
                </span>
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

            {googleClientId && (
              <div className="mt-3">
                <div className="my-2.5 flex items-center gap-2 text-[11px] text-slate-400">
                  <span className="h-px flex-1 bg-white/10" />
                  <span>OR</span>
                  <span className="h-px flex-1 bg-white/10" />
                </div>
                <button
                  type="button"
                  disabled={loading}
                  onClick={() => {
                    if (window.google?.accounts?.id) {
                      window.google.accounts.id.prompt();
                    } else {
                      setHelperMsg("Google Sign-In is initializing. Please try again in a moment.");
                    }
                  }}
                  className={`flex w-full items-center justify-center gap-2 rounded-xl border px-4 py-2.5 text-xs font-bold transition ${
                    isLight
                      ? "border-slate-300 bg-white text-slate-800 hover:bg-slate-50"
                      : "border-white/15 bg-white/5 text-white hover:bg-white/10"
                  }`}
                >
                  <span aria-hidden="true">G</span>
                  <span>Continue with Google</span>
                </button>
              </div>
            )}

            {helperMsg && (
              <p className="mt-3 rounded-xl border border-indigo-400/30 bg-indigo-500/10 px-3 py-2 text-center text-xs text-indigo-300">
                {helperMsg}
              </p>
            )}

            <div className="mt-4 flex flex-col items-center gap-1.5 text-center text-xs">
              <button
                type="button"
                onClick={() => setHelperMsg("Contact your StagePass admin or register a new account.")}
                className={`font-semibold hover:underline ${
                  isLight ? "text-indigo-600" : "text-indigo-300"
                }`}
              >
                Forgot password?
              </button>
            </div>
          </div>
        </div>

        <div aria-hidden="true" className="h-4" />
      </section>
    </div>
  );
}

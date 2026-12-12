import { useEffect, useState } from "react";
import { THEME_PALETTES } from "./AuroraBackground";
import Button from "./ui/Button";
import { INPUT_CLASS, SelectField, TextField } from "./ui/Field";
import { Panel, SectionHeader } from "./ui/Layout";

const GITHUB_URL = "https://github.com/Kridha24/event-ticket-booking-system";

const SECTIONS = [
  { id: "appearance", label: "Appearance", icon: "🎨", tone: "from-fuchsia-500 to-pink-500" },
  { id: "profile", label: "Profile", icon: "👤", tone: "from-cyan-500 to-blue-500" },
  { id: "docs", label: "Documentation", icon: "📘", tone: "from-amber-500 to-orange-500" },
  { id: "about", label: "About & GitHub", icon: "🚀", tone: "from-emerald-500 to-teal-500" },
  { id: "feedback", label: "Feedback", icon: "💬", tone: "from-violet-500 to-indigo-500" },
];

const API_ROWS = [
  ["POST /api/auth/register, /login", "Public (Rate Limited)", "JWT auth + bcrypt"],
  ["GET /api/events, /api/events/search", "Public", "Upcoming events & multi-filter search"],
  ["POST /api/events/:id/book", "Authenticated", "Row-locked booking + Idempotency-Key + Promo"],
  ["GET /api/bookings/me", "Authenticated", "User bookings with event summary"],
  ["POST /api/bookings/:id/cancel", "Owner", "Restores seats & promo usage before start"],
  ["POST / PUT / DELETE /api/events", "Admin", "CRUD + active-booking delete guard"],
  ["POST /api/events/:id/add-seats", "Admin", "Row-locked seat capacity increment"],
  ["GET /api/events/analytics", "Admin", "Live revenue & occupancy metrics"],
];

const STACK_BADGES = [
  "FastAPI",
  "PostgreSQL 16",
  "SQLAlchemy 2",
  "Alembic",
  "React 19",
  "Tailwind CSS v4",
  "Vite 6",
  "Pytest (95% cov)",
  "Vitest",
  "Docker Compose",
  "GitHub Actions CI",
];

/**
 * Unified Settings & Documentation hub:
 * Appearance, Profile, Project Documentation, About + GitHub, and Feedback.
 */
export default function SettingsPage({
  user,
  activeBookingsCount,
  theme,
  onThemeChange,
  colorMode = "dark",
  onColorModeChange,
  motionEnabled,
  onMotionChange,
  onUpdateProfile,
  onLogout,
  onSignIn,
  onNotify,
  initialSection = "appearance",
}) {
  const [section, setSection] = useState(initialSection);

  useEffect(() => {
    setSection(initialSection);
  }, [initialSection]);
  const [editingProfile, setEditingProfile] = useState(false);
  const [profileName, setProfileName] = useState(user?.name || "");
  const [savingProfile, setSavingProfile] = useState(false);
  const [fbForm, setFbForm] = useState({ category: "UI / UX", rating: "5", message: "" });
  const [feedbackList, setFeedbackList] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem("stagepass_feedback") || "[]");
    } catch {
      return [];
    }
  });

  const displayName = user?.name || user?.sub?.split("@")[0] || "Guest";

  const handleProfileSave = async (e) => {
    e.preventDefault();
    if (!profileName.trim() || !onUpdateProfile) return;
    setSavingProfile(true);
    try {
      const ok = await onUpdateProfile(profileName.trim());
      if (ok) setEditingProfile(false);
    } finally {
      setSavingProfile(false);
    }
  };

  const handleFeedbackSubmit = (e) => {
    e.preventDefault();
    if (!fbForm.message.trim()) return;
    const entry = {
      id: Date.now(),
      author: user?.sub || "Guest",
      category: fbForm.category,
      rating: Number(fbForm.rating),
      message: fbForm.message.trim(),
      createdAt: new Date().toLocaleString("en-IN"),
    };
    const next = [entry, ...feedbackList].slice(0, 10);
    setFeedbackList(next);
    localStorage.setItem("stagepass_feedback", JSON.stringify(next));
    setFbForm({ category: "UI / UX", rating: "5", message: "" });
    onNotify?.("success", "Thanks for your feedback! Saved locally.");
  };

  return (
    <section className="w-full text-left">
      <SectionHeader
        title="Settings & Documentation"
        subtitle="Customize appearance, edit your profile, explore system docs, and share feedback."
      />

      <div className="flex flex-col gap-4 md:flex-row md:items-start">
        {/* LEFT SETTINGS MENU (flush near sidebar) */}
        <aside className="flex shrink-0 flex-row gap-1.5 overflow-x-auto rounded-2xl border border-white/10 bg-ink-850/75 p-2 backdrop-blur-md md:w-52 md:flex-col">
          {SECTIONS.map((item) => {
            const active = section === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setSection(item.id)}
                className={`flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-left text-xs font-bold whitespace-nowrap transition-all duration-200 ${
                  active
                    ? `bg-linear-to-r ${item.tone} text-white shadow-lg`
                    : "text-slate-300 hover:translate-x-0.5 hover:bg-white/5 hover:text-white"
                }`}
              >
                <span aria-hidden="true" className="text-sm leading-none">
                  {item.icon}
                </span>
                <span>{item.label}</span>
              </button>
            );
          })}
        </aside>

        {/* RIGHT SETTINGS CONTENT */}
        <div key={section} className="min-w-0 flex-1 animate-panel-in">

      {section === "appearance" && (
        <Panel className="flex flex-col gap-6 animate-fade-up">
          {onColorModeChange && (
            <div className="flex flex-wrap items-center justify-between gap-4 border-b border-white/10 pb-5">
              <div>
                <h3 className="text-lg font-bold text-white">Display Theme</h3>
                <p className="text-xs text-slate-400">
                  Switch between Dark Aurora and crisp Light Mode.
                </p>
              </div>
              <div className="flex gap-2 rounded-2xl border border-white/15 bg-white/5 p-1">
                {[
                  ["dark", "🌙 Dark"],
                  ["light", "☀️ Light"],
                ].map(([mode, label]) => (
                  <button
                    key={mode}
                    type="button"
                    onClick={() => onColorModeChange(mode)}
                    className={`rounded-xl px-4 py-1.5 text-xs font-extrabold transition ${
                      colorMode === mode
                        ? "bg-linear-to-r from-indigo-500 to-fuchsia-500 text-white shadow-md"
                        : "text-slate-300 hover:text-white"
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>
          )}

          <div>
            <h3 className="text-lg font-bold text-white">Color Palette</h3>
            <p className="text-xs text-slate-400">
              Switch the live scroll-reactive aurora background theme.
            </p>
            <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {Object.entries(THEME_PALETTES).map(([key, pal]) => {
                const selected = theme === key;
                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() => onThemeChange(key)}
                    className={`rounded-2xl border p-3 text-left transition-all duration-200 hover:-translate-y-0.5 ${
                      selected
                        ? "border-fuchsia-400 bg-white/10 shadow-[0_0_24px_rgb(217_70_239/0.3)]"
                        : "border-white/10 bg-white/5 hover:border-white/25"
                    }`}
                  >
                    <div className={`mb-2.5 h-8 w-full rounded-xl bg-linear-to-r ${pal.preview}`} />
                    <div className="text-sm font-bold text-white">{pal.name}</div>
                    <div className="text-[11px] text-slate-400">
                      {selected ? "Active theme" : "Click to apply"}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-4 border-t border-white/10 pt-5">
            <div>
              <h3 className="text-base font-bold text-white">Scroll-Reactive Background Motion</h3>
              <p className="text-xs text-slate-400">
                Moves and breathes colorful aurora layers as you scroll through events.
              </p>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={motionEnabled}
              onClick={() => onMotionChange(!motionEnabled)}
              className={`rounded-full px-4 py-2 text-xs font-extrabold transition ${
                motionEnabled
                  ? "bg-linear-to-r from-emerald-500 to-cyan-500 text-white shadow-md"
                  : "border border-white/15 bg-white/5 text-slate-300"
              }`}
            >
              {motionEnabled ? "Motion ON" : "Motion OFF"}
            </button>
          </div>
        </Panel>
      )}

      {section === "profile" && (
        <Panel className="animate-fade-up">
          {user ? (
            <div className="flex flex-col gap-5">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div className="flex items-center gap-4">
                  <span className="grid size-14 place-items-center rounded-2xl bg-linear-to-br from-indigo-500 via-fuchsia-500 to-cyan-400 text-xl font-extrabold text-white shadow-lg">
                    {displayName[0]?.toUpperCase() || "U"}
                  </span>
                  <div>
                    <h3 className="text-xl font-bold text-white">{displayName}</h3>
                    <p className="text-sm text-slate-400">{user.sub}</p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <span className="rounded-full border border-purple-400/40 bg-purple-500/15 px-3 py-1 text-xs font-extrabold text-purple-300 uppercase">
                    {user.role}
                  </span>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => {
                      setProfileName(user.name || displayName);
                      setEditingProfile((v) => !v);
                    }}
                  >
                    {editingProfile ? "Cancel Edit" : "Edit Profile"}
                  </Button>
                </div>
              </div>

              {editingProfile && (
                <form
                  onSubmit={handleProfileSave}
                  className="flex flex-col gap-3 rounded-2xl border border-cyan-400/30 bg-white/5 p-4 animate-fade-up sm:flex-row sm:items-end"
                >
                  <TextField
                    label="Display Name"
                    className="flex-1"
                    required
                    value={profileName}
                    onChange={(e) => setProfileName(e.target.value)}
                  />
                  <Button type="submit" disabled={savingProfile}>
                    {savingProfile ? "Saving..." : "Save Changes"}
                  </Button>
                </form>
              )}

              <div className="grid gap-3 border-t border-white/10 pt-4 sm:grid-cols-3">
                <div className="rounded-xl border border-white/10 bg-white/5 p-3">
                  <span className="text-[11px] text-slate-400">User ID</span>
                  <div className="text-base font-bold text-white">#{user.user_id ?? "—"}</div>
                </div>
                <div className="rounded-xl border border-white/10 bg-white/5 p-3">
                  <span className="text-[11px] text-slate-400">Confirmed Bookings</span>
                  <div className="text-base font-bold text-emerald-400">{activeBookingsCount}</div>
                </div>
                <div className="rounded-xl border border-white/10 bg-white/5 p-3">
                  <span className="text-[11px] text-slate-400">Auth Session</span>
                  <div className="text-base font-bold text-cyan-300">JWT Active</div>
                </div>
              </div>

              <div className="flex justify-end">
                <Button variant="danger" onClick={onLogout}>
                  Sign out of StagePass
                </Button>
              </div>
            </div>
          ) : (
            <div className="py-6 text-center">
              <h3 className="text-lg font-bold text-white">Not signed in</h3>
              <p className="mt-1 mb-4 text-sm text-slate-400">
                Sign in to view your account details and booking history.
              </p>
              <Button onClick={onSignIn}>Sign in / Create Account</Button>
            </div>
          )}
        </Panel>
      )}

      {section === "docs" && (
        <div className="flex flex-col gap-5 animate-fade-up">
          <Panel>
            <h3 className="mb-1 text-lg font-bold text-white">Architecture &amp; Business Rules</h3>
            <p className="mb-4 text-xs text-slate-400">
              How StagePass guarantees zero overbooking, idempotent retries, and clean separation of concerns.
            </p>
            <ul className="grid gap-2.5 text-sm text-slate-300 sm:grid-cols-2">
              <li className="rounded-xl border border-white/10 bg-white/5 p-3">
                <strong className="block text-cyan-300">Row-Level Locking</strong>
                PostgreSQL <code className="text-xs">SELECT ... FOR UPDATE</code> serializes concurrent ticket &amp; promo updates.
              </li>
              <li className="rounded-xl border border-white/10 bg-white/5 p-3">
                <strong className="block text-fuchsia-300">Idempotency Keys</strong>
                Unique <code className="text-xs">(user_id, idempotency_key)</code> + <code className="text-xs">IntegrityError</code> recovery prevents duplicate charges.
              </li>
              <li className="rounded-xl border border-white/10 bg-white/5 p-3">
                <strong className="block text-emerald-300">Booking &amp; Cancellation Rules</strong>
                Whole-number tickets (&ge; 1, &le; seats), upcoming events only, seat + promo restoration on cancel.
              </li>
              <li className="rounded-xl border border-white/10 bg-white/5 p-3">
                <strong className="block text-amber-300">Observability &amp; Security</strong>
                <code className="text-xs">X-Request-ID</code> timing logs, <code className="text-xs">SELECT 1</code> healthcheck, and auth rate limiting.
              </li>
            </ul>
          </Panel>

          <Panel>
            <h3 className="mb-3 text-lg font-bold text-white">REST API Reference</h3>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-white/10 text-slate-400">
                    <th className="py-2 pr-3">Endpoint</th>
                    <th className="py-2 pr-3">Access</th>
                    <th className="py-2">Behavior</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/10 text-slate-200">
                  {API_ROWS.map(([ep, access, desc]) => (
                    <tr key={ep}>
                      <td className="py-2.5 pr-3 font-mono text-purple-300">{ep}</td>
                      <td className="py-2.5 pr-3 text-cyan-300">{access}</td>
                      <td className="py-2.5 text-slate-300">{desc}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Panel>

          <Panel>
            <h3 className="mb-2 text-lg font-bold text-white">Quick Run Commands</h3>
            <pre className="dark-surface overflow-x-auto rounded-xl border border-slate-700/60 bg-slate-900 p-3.5 font-mono text-xs text-emerald-300">
{`# One-command full stack
docker compose up --build

# Backend tests (49 passed, ~95% coverage)
cd backend && source venv/bin/activate && pytest --cov=app

# Frontend tests & build (12 passed)
cd frontend && npm test && npm run build`}
            </pre>
          </Panel>
        </div>
      )}

      {section === "about" && (
        <Panel className="flex flex-col gap-5 animate-fade-up">
          <div>
            <h3 className="text-xl font-extrabold text-white">About StagePass</h3>
            <p className="mt-1.5 text-sm leading-relaxed text-slate-300">
              StagePass is a full-stack, concurrency-safe Event Ticket Booking System built with
              Test-Driven Development (Red → Green → Refactor), PostgreSQL row locking, Alembic
              migrations, and a modular Tailwind CSS v4 React SPA.
            </p>
          </div>

          <div>
            <h4 className="mb-2.5 text-xs font-bold tracking-wider text-slate-400 uppercase">
              Tech Stack
            </h4>
            <div className="flex flex-wrap gap-2">
              {STACK_BADGES.map((badge) => (
                <span
                  key={badge}
                  className="rounded-full border border-white/15 bg-white/5 px-3 py-1 text-xs font-semibold text-cyan-200"
                >
                  {badge}
                </span>
              ))}
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-white/15 bg-white/5 p-4">
            <div>
              <strong className="block text-sm text-white">GitHub Repository</strong>
              <span className="text-xs text-slate-400">{GITHUB_URL}</span>
            </div>
            <a
              href={GITHUB_URL}
              target="_blank"
              rel="noreferrer"
              className="rounded-xl bg-linear-to-r from-indigo-500 to-fuchsia-500 px-4 py-2 text-xs font-bold text-white shadow-md transition hover:-translate-y-0.5"
            >
              Open on GitHub ↗
            </a>
          </div>
        </Panel>
      )}

      {section === "feedback" && (
        <Panel className="flex flex-col gap-5 animate-fade-up">
          <form onSubmit={handleFeedbackSubmit} className="flex flex-col gap-4">
            <h3 className="text-lg font-bold text-white">Share Feedback</h3>
            <div className="grid gap-3.5 sm:grid-cols-2">
              <SelectField
                label="Category"
                options={["UI / UX", "Booking Flow", "Performance", "Feature Request"]}
                value={fbForm.category}
                onChange={(e) => setFbForm({ ...fbForm, category: e.target.value })}
              />
              <SelectField
                label="Rating"
                options={["5", "4", "3", "2", "1"]}
                value={fbForm.rating}
                onChange={(e) => setFbForm({ ...fbForm, rating: e.target.value })}
              />
            </div>
            <label className="flex flex-col gap-1.5 text-[13px] font-semibold text-slate-200">
              <span>Your Message</span>
              <textarea
                rows="3"
                required
                placeholder="Tell us what you liked or what we can improve..."
                value={fbForm.message}
                onChange={(e) => setFbForm({ ...fbForm, message: e.target.value })}
                className={INPUT_CLASS}
              />
            </label>
            <div className="flex justify-end">
              <Button type="submit">Submit Feedback</Button>
            </div>
          </form>

          {feedbackList.length > 0 && (
            <div className="border-t border-white/10 pt-4">
              <h4 className="mb-2.5 text-xs font-bold tracking-wider text-slate-400 uppercase">
                Recent Feedback
              </h4>
              <div className="flex flex-col gap-2.5">
                {feedbackList.map((fb) => (
                  <div key={fb.id} className="rounded-xl border border-white/10 bg-white/5 p-3 text-xs">
                    <div className="mb-1 flex justify-between text-slate-400">
                      <span className="font-bold text-purple-300">
                        {fb.category} · {"★".repeat(fb.rating)}
                      </span>
                      <span>{fb.createdAt}</span>
                    </div>
                    <p className="text-slate-200">{fb.message}</p>
                  </div>
                ))}
              </div>
            </div>
          )}
        </Panel>
      )}
        </div>
      </div>
    </section>
  );
}

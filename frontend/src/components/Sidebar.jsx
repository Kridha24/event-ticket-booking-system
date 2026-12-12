import { useState } from "react";
import Button from "./ui/Button";

function IconBadge({ gradient, children }) {
  return (
    <span
      className={`grid size-8 shrink-0 place-items-center rounded-xl bg-linear-to-br ${gradient} text-white shadow-md transition-transform duration-200 group-hover:scale-110`}
    >
      {children}
    </span>
  );
}

const ICONS = {
  discover: (
    <svg viewBox="0 0 24 24" className="size-4" fill="none" stroke="currentColor" strokeWidth="2.2">
      <circle cx="12" cy="12" r="9" />
      <polygon points="15.5 8.5 13.5 13.5 8.5 15.5 10.5 10.5 15.5 8.5" fill="currentColor" />
    </svg>
  ),
  tickets: (
    <svg viewBox="0 0 24 24" className="size-4" fill="none" stroke="currentColor" strokeWidth="2.2">
      <path d="M3 9V7a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v2a3 3 0 0 0 0 6v2a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-2a3 3 0 0 0 0-6Z" />
      <path d="M13 5v14" strokeDasharray="2 2" />
    </svg>
  ),
  admin: (
    <svg viewBox="0 0 24 24" className="size-4" fill="none" stroke="currentColor" strokeWidth="2.2">
      <rect x="3" y="4" width="18" height="17" rx="3" />
      <path d="M12 10v6M9 13h6M8 2v4M16 2v4" />
    </svg>
  ),
  analytics: (
    <svg viewBox="0 0 24 24" className="size-4" fill="none" stroke="currentColor" strokeWidth="2.2">
      <path d="M4 20h16M7 16v-5M12 16V7M17 16v-8" strokeLinecap="round" />
    </svg>
  ),
  settings: (
    <svg viewBox="0 0 24 24" className="size-4" fill="none" stroke="currentColor" strokeWidth="2.2">
      <circle cx="12" cy="12" r="3" />
      <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1Z" />
    </svg>
  ),
};

function SidebarItem({ active, onClick, icon, gradient, label, badge }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-current={active ? "page" : undefined}
      className={`group flex w-full items-center gap-3 rounded-2xl px-3 py-2.5 text-left text-sm font-semibold transition-all duration-200 ${
        active
          ? "border border-white/15 bg-white/10 text-white shadow-[0_8px_24px_rgb(99_102_241/0.22)]"
          : "border border-transparent text-slate-300 hover:translate-x-1 hover:bg-white/5 hover:text-white"
      }`}
    >
      <IconBadge gradient={gradient}>{icon}</IconBadge>
      <span className="flex-1 truncate">{label}</span>
      {badge > 0 && (
        <span className="rounded-full bg-linear-to-r from-indigo-500 to-pink-500 px-2 py-0.5 text-[11px] font-extrabold text-white shadow-sm">
          {badge}
        </span>
      )}
    </button>
  );
}

/**
 * Left navigation sidebar with colorful gradient icons.
 * Sticky on desktop (`lg:w-64`), collapsible bar on mobile.
 */
export default function Sidebar({
  user,
  activeTab,
  onNavigate,
  activeBookingsCount,
  colorMode = "dark",
  onToggleColorMode,
  onSignIn,
  onSignUp,
  onLogout,
}) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const isAdmin = user?.role === "admin";
  const displayName = user?.name || user?.sub?.split("@")[0] || "";

  const go = (tab) => {
    onNavigate(tab);
    setMobileOpen(false);
  };

  const navContent = (
    <div className="flex h-full flex-col justify-between gap-6">
      <div>
        <button
          type="button"
          onClick={() => go("discover")}
          className="mb-6 flex items-center gap-2.5 px-2 text-xl font-extrabold tracking-tight"
        >
          <span className="size-3.5 rounded-full bg-linear-to-br from-indigo-400 via-fuchsia-400 to-cyan-400 shadow-[0_0_14px_rgb(244_114_182/0.85)]" />
          <span className="stagepass-wordmark bg-linear-to-r from-white via-purple-200 to-cyan-200 bg-clip-text text-transparent">
            StagePass
          </span>
        </button>

        <div className="mb-2 px-2 text-[10px] font-bold tracking-widest text-slate-500 uppercase">
          {isAdmin ? "Admin Console" : "Explore & Manage"}
        </div>

        <nav className="flex flex-col gap-1.5" aria-label="Main navigation">
          {isAdmin ? (
            <>
              <SidebarItem
                active={activeTab === "analytics"}
                onClick={() => go("analytics")}
                icon={ICONS.analytics}
                gradient="from-emerald-500 to-teal-600"
                label="Admin Dashboard"
              />
              <SidebarItem
                active={activeTab === "discover"}
                onClick={() => go("discover")}
                icon={ICONS.discover}
                gradient="from-cyan-500 to-blue-600"
                label="Manage Events"
              />
              <SidebarItem
                active={activeTab === "admin"}
                onClick={() => go("admin")}
                icon={ICONS.admin}
                gradient="from-amber-500 to-orange-600"
                label="Host & Promos"
              />
            </>
          ) : (
            <>
              <SidebarItem
                active={activeTab === "discover"}
                onClick={() => go("discover")}
                icon={ICONS.discover}
                gradient="from-cyan-500 to-blue-600"
                label="Discover"
              />
              {user && (
                <SidebarItem
                  active={activeTab === "tickets"}
                  onClick={() => go("tickets")}
                  icon={ICONS.tickets}
                  gradient="from-fuchsia-500 to-pink-600"
                  label="My Bookings"
                  badge={activeBookingsCount}
                />
              )}
            </>
          )}
          <SidebarItem
            active={activeTab === "settings"}
            onClick={() => go("settings")}
            icon={ICONS.settings}
            gradient="from-violet-500 to-indigo-600"
            label="Settings & Docs"
          />
        </nav>
      </div>

      <div className="flex flex-col gap-3 border-t border-white/10 pt-4">
        {onToggleColorMode && (
          <button
            type="button"
            onClick={onToggleColorMode}
            className="flex w-full items-center justify-between rounded-xl border border-white/15 bg-white/5 px-3 py-2 text-xs font-bold text-slate-200 transition hover:bg-white/10"
          >
            <span>{colorMode === "dark" ? "🌙 Dark Theme" : "☀️ Light Theme"}</span>
            <span className="rounded-full bg-linear-to-r from-indigo-500 to-fuchsia-500 px-2 py-0.5 text-[10px] text-white">
              Switch
            </span>
          </button>
        )}
        {user ? (
          <div className="flex flex-col gap-3">
            <div className="flex items-center gap-2.5 rounded-2xl border border-white/10 bg-white/5 p-2.5">
              <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-linear-to-br from-indigo-500 via-purple-500 to-pink-500 text-sm font-extrabold text-white shadow-md">
                {displayName[0]?.toUpperCase() || "U"}
              </span>
              <div className="min-w-0 flex-1 leading-tight">
                <div className="truncate text-xs font-bold text-white">{displayName}</div>
                <div className="truncate text-[11px] text-slate-400">{user.sub}</div>
                <span className="mt-0.5 inline-block text-[10px] font-extrabold text-purple-300 uppercase">
                  {user.role}
                </span>
              </div>
            </div>
            <Button variant="ghost" size="sm" className="w-full" onClick={onLogout}>
              Sign out
            </Button>
          </div>
        ) : (
          <div className="flex flex-col gap-2">
            <Button variant="ghost" size="sm" className="w-full" onClick={onSignIn}>
              Sign in
            </Button>
            <Button size="sm" className="w-full" onClick={onSignUp}>
              Get Started
            </Button>
          </div>
        )}
      </div>
    </div>
  );

  return (
    <>
      {/* Mobile top bar */}
      <header className="sticky top-0 z-40 flex items-center justify-between border-b border-white/10 bg-ink-950/85 px-4 py-3 backdrop-blur-lg lg:hidden">
        <button
          type="button"
          onClick={() => go("discover")}
          className="flex items-center gap-2 text-lg font-extrabold"
        >
          <span className="size-3 rounded-full bg-linear-to-br from-indigo-400 to-pink-400" />
          <span className="stagepass-wordmark bg-linear-to-r from-white to-purple-300 bg-clip-text text-transparent">
            StagePass
          </span>
        </button>
        <button
          type="button"
          aria-label="Toggle navigation menu"
          onClick={() => setMobileOpen((v) => !v)}
          className="rounded-xl border border-white/15 bg-white/5 px-3 py-1.5 text-xs font-bold text-white"
        >
          {mobileOpen ? "Close ✕" : "Menu ☰"}
        </button>
      </header>

      {/* Mobile slide-down drawer */}
      {mobileOpen && (
        <div className="fixed inset-x-0 top-[53px] bottom-0 z-50 overflow-y-auto border-t border-white/10 bg-ink-950/95 p-5 backdrop-blur-xl lg:hidden">
          {navContent}
        </div>
      )}

      {/* Desktop sticky left sidebar */}
      <aside className="hidden lg:sticky lg:top-0 lg:flex lg:h-screen lg:w-64 lg:shrink-0 lg:flex-col lg:border-r lg:border-white/10 lg:bg-ink-950/70 lg:p-5 lg:backdrop-blur-xl">
        {navContent}
      </aside>
    </>
  );
}

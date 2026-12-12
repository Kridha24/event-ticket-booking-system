import { useState } from "react";

const CITIES = [
  { label: "All Cities", value: "" },
  { label: "Bengaluru", value: "Bengaluru" },
  { label: "Mumbai", value: "Mumbai" },
  { label: "Delhi NCR", value: "Delhi" },
  { label: "Chennai", value: "Chennai" },
  { label: "Hyderabad", value: "Hyderabad" },
  { label: "Kolkata", value: "Kolkata" },
  { label: "Pune", value: "Pune" },
  { label: "Goa", value: "Goa" },
];

const NAV_CATEGORIES = [
  { id: "all", label: "All Events", category: "All" },
  { id: "sports", label: "Live Sports", category: "Sports" },
  { id: "concert", label: "Concerts", category: "Concert" },
  { id: "comedy", label: "Comedy", category: "Comedy" },
  { id: "festival", label: "Music Festivals", category: "Concert" },
  { id: "theatre", label: "Theatre & Stage", category: "Theatre" },
  { id: "cricket", label: "Cricket & Football", category: "Sports" },
];

/**
 * BookMyShow-inspired sticky two-tier navigation header:
 * Tier 1: Brand, wide search bar, city selector, theme toggle, Sign In / User profile.
 * Tier 2: Category strip + ListYourShow, Offers, and My Bookings utility links.
 */
export default function TopNavbar({
  user,
  activeTab,
  filters,
  onChangeFilters,
  onNavigate,
  onOpenAuth,
  onOpenOffers,
  onLogout,
  activeBookingsCount = 0,
  colorMode = "dark",
  onToggleColorMode,
}) {
  const [activeNavId, setActiveNavId] = useState("all");
  const isLight = colorMode === "light";

  const handleCategoryPick = (item) => {
    setActiveNavId(item.id);
    onChangeFilters({ ...filters, category: item.category });
    onNavigate("discover");
  };

  const selectedCity =
    CITIES.find((c) => c.value === (filters.venue || ""))?.value ?? filters.venue ?? "";

  return (
    <header
      className={`sticky top-0 z-40 border-b backdrop-blur-xl transition-colors ${
        isLight
          ? "border-slate-200/90 bg-white/95 text-slate-900 shadow-xs"
          : "border-white/10 bg-[#080d1a]/95 text-white"
      }`}
    >
      {/* Tier 1: Main Bar */}
      <div className="mx-auto flex max-w-7xl flex-wrap items-center gap-3 px-4 py-3 sm:px-6 lg:flex-nowrap lg:gap-5">
        {/* Left: Brand */}
        <button
          type="button"
          onClick={() => {
            setActiveNavId("all");
            onChangeFilters({ ...filters, category: "All" });
            onNavigate("discover");
          }}
          className="flex shrink-0 items-center gap-2.5 text-left"
        >
          <svg
            aria-hidden="true"
            viewBox="0 0 36 28"
            className="h-7 w-8 -rotate-6 drop-shadow-[0_4px_10px_rgb(132_204_22/0.35)]"
          >
            <path
              d="M4 3h28a2 2 0 0 1 2 2v5.5a3.5 3.5 0 0 0 0 7V23a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2v-5.5a3.5 3.5 0 0 0 0-7V5a2 2 0 0 1 2-2Z"
              fill="#84cc16"
            />
            <line
              x1="23"
              y1="5"
              x2="23"
              y2="23"
              stroke="#080d1a"
              strokeOpacity="0.45"
              strokeDasharray="2.5 2.5"
              strokeWidth="1.5"
            />
          </svg>
          <span className="font-display text-xl font-black tracking-tight sm:text-2xl">
            <span className={isLight ? "text-slate-900" : "text-white"}>Stage</span>
            <span className="text-lime-400">Pass</span>
          </span>
        </button>

        {/* Center: Wide Rounded Search Bar */}
        <div className="order-3 w-full flex-1 lg:order-2 lg:w-auto">
          <div className="relative flex items-center">
            <span
              aria-hidden="true"
              className="pointer-events-none absolute left-3.5 text-sm text-slate-400"
            >
              🔍
            </span>
            <input
              type="search"
              aria-label="Search events"
              value={filters.name}
              onChange={(e) => {
                onChangeFilters({ ...filters, name: e.target.value });
                if (activeTab !== "discover") onNavigate("discover");
              }}
              placeholder="Search for Matches, Concerts, Standup, Festivals, Theatre..."
              className={`w-full rounded-full border py-2 pr-9 pl-10 text-sm outline-none transition ${
                isLight
                  ? "border-slate-200 bg-slate-100/90 text-slate-900 placeholder:text-slate-500 focus:border-lime-600 focus:bg-white focus:ring-2 focus:ring-lime-500/20"
                  : "border-white/12 bg-[#0d1426] text-white placeholder:text-slate-400 focus:border-lime-400 focus:ring-2 focus:ring-lime-400/20"
              }`}
            />
            {filters.name && (
              <button
                type="button"
                aria-label="Clear search"
                onClick={() => onChangeFilters({ ...filters, name: "" })}
                className="absolute right-3 text-xs font-bold text-slate-400 hover:text-lime-400"
              >
                ✕
              </button>
            )}
          </div>
        </div>

        {/* Right: City Selector, Theme Toggle, Sign In / Profile */}
        <div className="order-2 ml-auto flex shrink-0 items-center gap-2 sm:gap-2.5 lg:order-3">
          <label className="relative flex items-center">
            <span className="sr-only">Select city</span>
            <select
              aria-label="City filter"
              value={selectedCity}
              onChange={(e) => {
                onChangeFilters({ ...filters, venue: e.target.value });
                onNavigate("discover");
              }}
              className={`cursor-pointer rounded-full border px-3 py-1.5 text-xs font-semibold outline-none transition ${
                isLight
                  ? "border-slate-200 bg-slate-100 text-slate-800 hover:border-slate-300"
                  : "border-white/12 bg-[#0d1426] text-slate-200 hover:border-white/25"
              }`}
            >
              {CITIES.map((c) => (
                <option key={c.label} value={c.value}>
                  📍 {c.label}
                </option>
              ))}
            </select>
          </label>

          <button
            type="button"
            aria-label="Toggle color theme"
            onClick={onToggleColorMode}
            className={`grid size-8 place-items-center rounded-full border text-sm transition ${
              isLight
                ? "border-slate-200 bg-slate-100 text-slate-800 hover:bg-slate-200"
                : "border-white/12 bg-[#0d1426] text-slate-200 hover:border-lime-400/40"
            }`}
            title={isLight ? "Switch to Dark Theme" : "Switch to Light Theme"}
          >
            {isLight ? "🌙" : "☀️"}
          </button>

          {!user ? (
            <button
              type="button"
              onClick={() => onOpenAuth("login")}
              className="rounded-full bg-lime-400 px-4 py-1.5 text-xs font-extrabold text-[#080d1a] shadow-[0_4px_14px_rgb(132_204_22/0.3)] transition hover:bg-lime-300"
            >
              Sign In
            </button>
          ) : (
            <div className="flex items-center gap-2">
              {user.role === "admin" && (
                <button
                  type="button"
                  onClick={() => onNavigate("analytics")}
                  className={`hidden rounded-full border px-3 py-1.5 text-xs font-bold transition sm:inline-flex ${
                    activeTab === "analytics"
                      ? "border-lime-400 bg-lime-400/15 text-lime-400"
                      : isLight
                        ? "border-slate-200 bg-slate-100 text-slate-700 hover:bg-slate-200"
                        : "border-white/15 bg-white/5 text-slate-200 hover:bg-white/10"
                  }`}
                >
                  Admin Console
                </button>
              )}
              <button
                type="button"
                onClick={() => onNavigate("settings")}
                className={`flex items-center gap-2 rounded-full border px-2.5 py-1 text-xs font-semibold transition ${
                  activeTab === "settings"
                    ? "border-lime-400 bg-lime-400/15"
                    : isLight
                      ? "border-slate-200 bg-slate-100 text-slate-800 hover:bg-slate-200"
                      : "border-white/15 bg-white/5 text-slate-100 hover:bg-white/10"
                }`}
                title="Profile & Settings"
              >
                <span className="grid size-6 place-items-center rounded-full bg-lime-400 text-[11px] font-black text-[#080d1a]">
                  {(user.name || user.sub || "U")[0].toUpperCase()}
                </span>
                <span className="hidden max-w-[100px] truncate sm:inline">
                  {user.name || user.sub?.split("@")[0]}
                </span>
              </button>
              <button
                type="button"
                onClick={onLogout}
                className={`rounded-full border px-3 py-1.5 text-xs font-semibold transition ${
                  isLight
                    ? "border-slate-200 text-slate-700 hover:bg-slate-100"
                    : "border-white/12 text-slate-300 hover:border-white/25 hover:text-white"
                }`}
              >
                Sign Out
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Tier 2: Secondary Category & Utility Strip */}
      <div
        className={`border-t ${
          isLight ? "border-slate-200/80 bg-slate-50/90" : "border-white/8 bg-[#0d1426]/90"
        }`}
      >
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 overflow-x-auto px-4 py-2 text-xs sm:px-6">
          <nav aria-label="Event categories" className="flex shrink-0 items-center gap-1 sm:gap-2">
            {NAV_CATEGORIES.map((item) => {
              const isActive = activeTab === "discover" && activeNavId === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleCategoryPick(item)}
                  className={`whitespace-nowrap rounded-full px-3 py-1 font-semibold transition ${
                    isActive
                      ? "bg-lime-400 font-extrabold text-[#080d1a]"
                      : isLight
                        ? "text-slate-600 hover:bg-slate-200/70 hover:text-slate-900"
                        : "text-slate-300 hover:bg-white/10 hover:text-white"
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>

          <div className="flex shrink-0 items-center gap-3 sm:gap-4">
            <button
              type="button"
              onClick={() => {
                if (user?.role === "admin") {
                  onNavigate("host");
                } else if (!user) {
                  onOpenAuth("login", "host");
                } else {
                  onNavigate("host-denied");
                }
              }}
              className={`whitespace-nowrap font-semibold transition ${
                activeTab === "host"
                  ? "text-lime-400"
                  : isLight
                    ? "text-slate-600 hover:text-slate-900"
                    : "text-slate-300 hover:text-lime-400"
              }`}
            >
              ListYourShow
            </button>

            <button
              type="button"
              onClick={onOpenOffers}
              className={`whitespace-nowrap font-semibold transition ${
                isLight ? "text-slate-600 hover:text-slate-900" : "text-slate-300 hover:text-lime-400"
              }`}
            >
              Offers
            </button>

            <button
              type="button"
              onClick={() => {
                if (!user) {
                  onOpenAuth("login", "tickets");
                } else {
                  onNavigate("tickets");
                }
              }}
              className={`inline-flex items-center gap-1.5 whitespace-nowrap font-semibold transition ${
                activeTab === "tickets"
                  ? "text-lime-400"
                  : isLight
                    ? "text-slate-600 hover:text-slate-900"
                    : "text-slate-300 hover:text-lime-400"
              }`}
            >
              <span>My Bookings</span>
              {user && activeBookingsCount > 0 && (
                <span className="rounded-full bg-lime-400 px-1.5 py-0.5 text-[10px] font-black text-[#080d1a]">
                  {activeBookingsCount}
                </span>
              )}
            </button>
          </div>
        </div>
      </div>
    </header>
  );
}

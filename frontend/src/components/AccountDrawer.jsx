import { useEffect } from "react";

/**
 * BookMyShow-inspired slide-over "Hey!" Account & Profile Drawer.
 * Opens from the top-right hamburger/profile button, closes on Escape or backdrop click,
 * and supports both Dark (Midnight Navy + Electric Lime) and Light themes.
 */
export default function AccountDrawer({
  open,
  user,
  colorMode = "dark",
  activeBookingsCount = 0,
  waitlist = [],
  onClose,
  onOpenAuth,
  onNavigate,
  onOpenOffers,
  onLogout,
}) {
  const isLight = colorMode === "light";
  const notifiedCount = waitlist.filter((w) => w.status === "NOTIFIED").length;
  const waitingCount = waitlist.filter((w) => w.status === "WAITING").length;
  const displayName = user?.name || user?.sub?.split("@")[0] || "";

  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open) return null;

  const menuItems = [
    {
      id: "notifications",
      icon: "🔔",
      title: "Notifications",
      subtitle:
        notifiedCount > 0
          ? `${notifiedCount} waitlist seat unlock alert(s)!`
          : "Live waitlist promotions & seat-hold alerts",
      locked: false,
      onClick: () => {
        onClose();
        if (!user) {
          onOpenAuth("login", "tickets");
        } else {
          onNavigate("tickets");
        }
      },
    },
    {
      id: "bookings",
      icon: "🎟️",
      title: "Your Bookings",
      subtitle: user
        ? `${activeBookingsCount} active ticket(s) & QR gate passes`
        : "View all your tickets & QR passes",
      locked: !user,
      onClick: () => {
        onClose();
        if (!user) {
          onOpenAuth("login", "tickets");
        } else {
          onNavigate("tickets");
        }
      },
    },
    {
      id: "waitlist",
      icon: "⏳",
      title: "Waitlist & Saved Events",
      subtitle: user
        ? `${waitingCount} waiting · ${notifiedCount} unlocked`
        : "View tracked events & waitlist status",
      locked: !user,
      onClick: () => {
        onClose();
        if (!user) {
          onOpenAuth("login", "tickets");
        } else {
          onNavigate("tickets");
        }
      },
    },
    {
      id: "offers",
      icon: "🎁",
      title: "Promo Offers & Rewards",
      subtitle: "Use WELCOME20 & unlock perks",
      locked: false,
      onClick: () => {
        onClose();
        onOpenOffers();
      },
    },
    ...(user?.role === "admin"
      ? [
          {
            id: "admin",
            icon: "🛡️",
            title: "Gate Pass Scanner & Admin Console",
            subtitle: "Admin / Organizer check-in & telemetry",
            locked: false,
            onClick: () => {
              onClose();
              onNavigate("analytics");
            },
          },
        ]
      : []),
    {
      id: "help",
      icon: "💬",
      title: "Help & Support",
      subtitle: "FAQs, tickets, and customer care",
      locked: false,
      onClick: () => {
        onClose();
        onNavigate("settings");
      },
    },
    {
      id: "settings",
      icon: "⚙️",
      title: "Account & Settings",
      subtitle: "Profile, security, and credentials",
      locked: !user,
      onClick: () => {
        onClose();
        if (!user) {
          onOpenAuth("login", "settings");
        } else {
          onNavigate("settings");
        }
      },
    },
  ];

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-black/60 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label="Account Drawer"
      onClick={onClose}
    >
      <aside
        onClick={(e) => e.stopPropagation()}
        className={`flex h-full w-full max-w-md flex-col border-l shadow-2xl transition-transform ${
          isLight
            ? "border-slate-200 bg-white text-slate-900"
            : "border-white/10 bg-[#080d1a] text-white"
        }`}
      >
        {/* Drawer Header */}
        <div
          className={`flex items-center justify-between border-b px-6 py-5 ${
            isLight ? "border-slate-200 bg-slate-50" : "border-white/10 bg-[#0d1426]"
          }`}
        >
          <div className="flex items-center gap-2.5">
            <h2 className="font-display text-2xl font-black tracking-tight">
              {user ? `Hey, ${displayName}!` : "Hey!"}
            </h2>
            {user && (
              <span className="rounded-full border border-lime-400/40 bg-lime-400/15 px-2.5 py-0.5 text-[10px] font-black tracking-wider text-lime-400 uppercase">
                {user.role === "admin" ? "Admin" : "Member"}
              </span>
            )}
          </div>
          <button
            type="button"
            aria-label="Close account drawer"
            onClick={onClose}
            className={`grid size-8 place-items-center rounded-full border text-sm font-bold transition ${
              isLight
                ? "border-slate-200 bg-white text-slate-700 hover:bg-slate-100"
                : "border-white/15 bg-white/5 text-slate-300 hover:bg-white/10 hover:text-white"
            }`}
          >
            ✕
          </button>
        </div>

        {/* Top Promo / Auth Banner Card */}
        <div className="px-5 pt-4 pb-2">
          {!user ? (
            <div
              className={`flex items-center justify-between gap-3 rounded-2xl border p-4 ${
                isLight
                  ? "border-lime-600/25 bg-lime-50/70"
                  : "border-lime-400/25 bg-[#0d1426]"
              }`}
            >
              <div className="flex items-center gap-3">
                <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-lime-400 text-lg text-[#080d1a] shadow-sm">
                  🎁
                </span>
                <p className={`text-xs font-semibold leading-snug ${isLight ? "text-slate-700" : "text-slate-200"}`}>
                  Unlock special offers &amp; VIP seat holds
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenAuth("login");
                }}
                className={`shrink-0 rounded-xl border-2 px-3 py-1.5 text-xs font-extrabold transition ${
                  isLight
                    ? "border-lime-600 text-lime-700 hover:bg-lime-600 hover:text-white"
                    : "border-lime-400 text-lime-400 hover:bg-lime-400 hover:text-[#080d1a]"
                }`}
              >
                Login / Register
              </button>
            </div>
          ) : (
            <div
              className={`flex items-center justify-between gap-3 rounded-2xl border p-4 ${
                isLight
                  ? "border-slate-200 bg-slate-50"
                  : "border-white/10 bg-[#0d1426]"
              }`}
            >
              <div className="min-w-0">
                <p className="truncate text-xs font-bold text-lime-400">{user.sub}</p>
                <p className={`text-xs ${isLight ? "text-slate-600" : "text-slate-400"}`}>
                  {activeBookingsCount} active booking(s) · {waitingCount + notifiedCount} waitlist
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onLogout();
                }}
                className={`shrink-0 rounded-xl border px-3 py-1.5 text-xs font-bold transition ${
                  isLight
                    ? "border-slate-300 text-slate-700 hover:bg-slate-200"
                    : "border-white/15 text-slate-200 hover:bg-white/10"
                }`}
              >
                Sign Out
              </button>
            </div>
          )}
        </div>

        {/* Structured Menu List Rows */}
        <nav aria-label="Account menu" className="flex-1 overflow-y-auto px-3 py-2">
          <ul className="flex flex-col gap-1">
            {menuItems.map((item) => (
              <li key={item.id}>
                <button
                  type="button"
                  onClick={item.onClick}
                  className={`flex w-full items-center gap-3.5 rounded-xl px-3.5 py-3 text-left transition ${
                    isLight ? "hover:bg-slate-100" : "hover:bg-white/5"
                  }`}
                >
                  <span
                    aria-hidden="true"
                    className={`grid size-9 shrink-0 place-items-center rounded-xl text-base ${
                      isLight ? "bg-slate-100" : "bg-white/5"
                    }`}
                  >
                    {item.icon}
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5">
                      <span
                        className={`text-sm font-bold ${
                          isLight ? "text-slate-900" : "text-white"
                        }`}
                      >
                        {item.title}
                      </span>
                      {item.locked && (
                        <span aria-label="Locked" className="text-[11px] opacity-75">
                          🔒
                        </span>
                      )}
                    </div>
                    <p
                      className={`truncate text-xs ${
                        isLight ? "text-slate-500" : "text-slate-400"
                      }`}
                    >
                      {item.subtitle}
                    </p>
                  </div>
                  <span
                    aria-hidden="true"
                    className={`text-base font-bold ${
                      isLight ? "text-slate-400" : "text-slate-500"
                    }`}
                  >
                    ›
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </nav>
      </aside>
    </div>
  );
}

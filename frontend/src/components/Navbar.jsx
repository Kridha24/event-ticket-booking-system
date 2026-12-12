import Button from "./ui/Button";

function NavTab({ active, onClick, children }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-current={active ? "page" : undefined}
      className={`inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-[13px] font-semibold whitespace-nowrap transition ${
        active
          ? "bg-linear-to-br from-indigo-600 to-pink-500 text-white shadow-[0_4px_14px_rgb(236_72_153/0.35)]"
          : "text-slate-400 hover:text-white"
      }`}
    >
      {children}
    </button>
  );
}

/**
 * Sticky top navigation. Tabs are role-aware: guests see Discover only,
 * signed-in users get My Tickets, admins additionally get Host/Analytics.
 */
export default function Navbar({ user, activeTab, onNavigate, activeBookingsCount, onSignIn, onSignUp, onLogout }) {
  const isAdmin = user?.role === "admin";

  return (
    <nav className="sticky top-0 z-40 border-b border-white/10 bg-ink-950/80 backdrop-blur-lg">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
        <button
          type="button"
          onClick={() => onNavigate("discover")}
          className="flex items-center gap-2.5 text-xl font-extrabold tracking-tight"
        >
          <span className="size-3 rounded-full bg-linear-to-br from-indigo-400 to-pink-400 shadow-[0_0_12px_rgb(244_114_182/0.8)]" />
          <span className="bg-linear-to-br from-white from-30% to-purple-300 bg-clip-text text-transparent">
            StagePass
          </span>
        </button>

        <div className="order-3 flex w-full gap-1.5 overflow-x-auto rounded-full border border-white/10 bg-white/5 p-1 md:order-none md:w-auto">
          <NavTab active={activeTab === "discover"} onClick={() => onNavigate("discover")}>
            Discover
          </NavTab>
          {user && (
            <NavTab active={activeTab === "tickets"} onClick={() => onNavigate("tickets")}>
              My Bookings
              {activeBookingsCount > 0 && (
                <span className="rounded-full bg-white px-1.5 text-[11px] font-extrabold text-indigo-600">
                  {activeBookingsCount}
                </span>
              )}
            </NavTab>
          )}
          {isAdmin && (
            <>
              <NavTab active={activeTab === "admin"} onClick={() => onNavigate("admin")}>
                + Host Event
              </NavTab>
              <NavTab active={activeTab === "analytics"} onClick={() => onNavigate("analytics")}>
                Analytics
              </NavTab>
            </>
          )}
        </div>

        <div className="flex items-center gap-2.5">
          {user ? (
            <>
              <div className="flex items-center gap-2 rounded-full border border-white/10 bg-white/5 py-1 pr-3 pl-1">
                <span className="grid size-7 place-items-center rounded-full bg-linear-to-br from-indigo-500 to-pink-500 text-xs font-bold text-white">
                  {user.sub[0].toUpperCase()}
                </span>
                <div className="hidden flex-col leading-tight sm:flex">
                  <span className="text-xs font-semibold text-slate-50">{user.sub}</span>
                  <span className="text-[10px] font-bold text-purple-400 uppercase">{user.role}</span>
                </div>
              </div>
              <Button variant="ghost" onClick={onLogout}>
                Sign out
              </Button>
            </>
          ) : (
            <>
              <Button variant="ghost" onClick={onSignIn}>
                Sign in
              </Button>
              <Button onClick={onSignUp}>Get Started</Button>
            </>
          )}
        </div>
      </div>
    </nav>
  );
}

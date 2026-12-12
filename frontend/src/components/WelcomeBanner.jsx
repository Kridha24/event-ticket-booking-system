/**
 * Personalized animated welcome banner greeting the signed-in user by name.
 */
export default function WelcomeBanner({ user, eventCount, bookingCount }) {
  const displayName = user?.name || user?.sub?.split("@")[0] || "Explorer";

  return (
    <section
      aria-label="Welcome banner"
      className="relative mb-7 overflow-hidden rounded-3xl border border-white/15 bg-linear-to-r from-indigo-950/80 via-fuchsia-950/60 to-cyan-950/70 bg-[length:200%_200%] p-6 text-left shadow-[0_18px_48px_rgb(79_70_229/0.22)] backdrop-blur-xl animate-gradient-x sm:p-7"
    >
      <div className="pointer-events-none absolute -top-12 -right-12 h-44 w-44 rounded-full bg-fuchsia-500/25 blur-3xl" />
      <div className="pointer-events-none absolute -bottom-12 left-1/3 h-40 w-40 rounded-full bg-cyan-400/20 blur-3xl" />

      <div className="relative flex flex-col justify-between gap-4 md:flex-row md:items-center">
        <div>
          <span className="mb-2 inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-3 py-1 text-[11px] font-bold tracking-wide text-cyan-200">
            <span className="size-2 animate-pulse rounded-full bg-emerald-400" />
            LIVE STAGEPASS MARKETPLACE
          </span>
          <h1 className="bg-linear-to-r from-white via-fuchsia-200 to-cyan-200 bg-clip-text text-2xl font-extrabold tracking-tight text-transparent sm:text-3xl">
            Welcome back, {displayName}!
          </h1>
          <p className="mt-1.5 max-w-2xl text-sm text-slate-300">
            Discover upcoming concerts, tech summits, sports &amp; comedy. Use code{" "}
            <code className="rounded bg-white/10 px-1.5 py-0.5 font-mono text-xs font-bold text-amber-300">
              WELCOME20
            </code>{" "}
            at checkout for 20% instant discount.
          </p>
        </div>

        <div className="flex shrink-0 flex-wrap gap-2.5">
          <div className="rounded-2xl border border-white/15 bg-white/8 px-4 py-2.5 text-center backdrop-blur-md">
            <div className="text-lg font-extrabold text-white">{eventCount}</div>
            <div className="text-[11px] font-semibold text-slate-300">Live Events</div>
          </div>
          <div className="rounded-2xl border border-white/15 bg-white/8 px-4 py-2.5 text-center backdrop-blur-md">
            <div className="text-lg font-extrabold text-fuchsia-300">{bookingCount}</div>
            <div className="text-[11px] font-semibold text-slate-300">My Bookings</div>
          </div>
        </div>
      </div>
    </section>
  );
}

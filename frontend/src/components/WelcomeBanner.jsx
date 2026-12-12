import HeroBackdrop3D from "./HeroBackdrop3D";

/**
 * Bold 3D-styled animated welcome banner personalized with the signed-in user's name.
 */
export default function WelcomeBanner({ user, eventCount, bookingCount, motionEnabled = true }) {
  const displayName = user?.name || user?.sub?.split("@")[0] || "Explorer";

  return (
    <section aria-label="Welcome banner" className="mb-7 [perspective:1200px]">
      <div className="group relative overflow-hidden rounded-3xl border border-white/20 bg-linear-to-br from-indigo-950/90 via-fuchsia-950/70 to-cyan-950/80 bg-[length:200%_200%] p-6 text-left shadow-[0_26px_60px_rgb(15_23_42/0.75),0_0_40px_rgb(217_70_239/0.18),inset_0_1px_0_rgb(255_255_255/0.22)] backdrop-blur-xl transition-all duration-500 ease-out animate-gradient-x hover:[transform:rotateX(2deg)_rotateY(-1.5deg)_translateY(-4px)] hover:shadow-[0_36px_75px_rgb(15_23_42/0.85),0_0_55px_rgb(56_189_248/0.28)] sm:p-8">
        <HeroBackdrop3D motionEnabled={motionEnabled} />
        <div className="pointer-events-none absolute -top-14 -right-12 h-52 w-52 rounded-full bg-fuchsia-500/30 blur-3xl transition-transform duration-700 group-hover:scale-125" />
        <div className="pointer-events-none absolute -bottom-16 left-1/4 h-48 w-48 rounded-full bg-cyan-400/25 blur-3xl transition-transform duration-700 group-hover:translate-x-6" />

        <div className="relative flex flex-col justify-between gap-6 md:flex-row md:items-center">
          <div>
            <span className="mb-3 inline-flex items-center gap-2 rounded-full border border-cyan-300/30 bg-white/10 px-3.5 py-1 text-[11px] font-extrabold tracking-widest text-cyan-200 uppercase shadow-sm backdrop-blur-md">
              <span className="size-2 animate-pulse rounded-full bg-emerald-400 shadow-[0_0_8px_#34d399]" />
              LIVE STAGEPASS MARKETPLACE
            </span>

            <h1 className="font-display bg-linear-to-r from-white via-fuchsia-200 to-cyan-200 bg-clip-text text-3xl font-black tracking-tight text-transparent [filter:drop-shadow(0_6px_18px_rgb(0_0_0/0.55))] sm:text-4xl lg:text-[42px]">
              Welcome back, {displayName}!
            </h1>

            <p className="mt-2 max-w-2xl text-sm leading-relaxed text-slate-200/90 sm:text-[15px]">
              Discover front-row concerts, comedy specials, sports &amp; tech summits. Apply{" "}
              <code className="rounded-lg border border-amber-400/30 bg-amber-400/15 px-2 py-0.5 font-mono text-xs font-extrabold text-amber-300 shadow-inner">
                WELCOME20
              </code>{" "}
              at checkout for 20% instant off.
            </p>
          </div>

          <div className="flex shrink-0 flex-wrap gap-3.5">
            <div className="rounded-2xl border border-white/20 bg-linear-to-b from-white/15 to-white/5 px-5 py-3 text-center shadow-[0_14px_28px_rgb(0_0_0/0.45),inset_0_1px_0_rgb(255_255_255/0.25)] backdrop-blur-md transition-transform duration-300 group-hover:-translate-y-1">
              <div className="font-display text-2xl font-black text-white">{eventCount}</div>
              <div className="text-[11px] font-bold tracking-wide text-cyan-200 uppercase">
                Live Events
              </div>
            </div>
            <div className="rounded-2xl border border-fuchsia-400/30 bg-linear-to-b from-fuchsia-500/20 to-indigo-900/20 px-5 py-3 text-center shadow-[0_14px_28px_rgb(0_0_0/0.45),inset_0_1px_0_rgb(255_255_255/0.25)] backdrop-blur-md transition-transform duration-300 group-hover:-translate-y-1.5">
              <div className="font-display text-2xl font-black text-fuchsia-200">{bookingCount}</div>
              <div className="text-[11px] font-bold tracking-wide text-fuchsia-200 uppercase">
                My Bookings
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

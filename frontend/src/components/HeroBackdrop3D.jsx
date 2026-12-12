/**
 * Hardware-accelerated CSS 3D stage rings + floating 3D ticket pass
 * rendered behind the hero/welcome section (`pointer-events-none`).
 */
export default function HeroBackdrop3D({ motionEnabled = true }) {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 overflow-hidden [perspective:1200px]"
    >
      {/* Layered 3D orbital stage rings */}
      <div
        className="absolute -top-24 right-8 size-72 [transform-style:preserve-3d] sm:size-96"
        style={{ transform: "rotateX(68deg) rotateY(-12deg)" }}
      >
        <div
          className={`absolute inset-0 rounded-full border border-cyan-400/25 shadow-[0_0_40px_rgb(34_211_238/0.15)] ${
            motionEnabled ? "animate-orbit-3d" : ""
          }`}
        />
        <div
          className={`absolute inset-6 rounded-full border border-dashed border-fuchsia-400/30 ${
            motionEnabled ? "animate-orbit-3d [animation-direction:reverse] [animation-duration:24s]" : ""
          }`}
        />
        <div className="absolute inset-14 rounded-full border border-indigo-400/20" />
      </div>

      {/* Floating 3D holographic mini ticket pass */}
      <div
        className={`hidden md:block absolute top-5 right-56 w-40 rounded-2xl border border-white/20 bg-linear-to-br from-white/15 to-white/5 p-3 opacity-55 shadow-[0_20px_40px_rgb(0_0_0/0.4)] backdrop-blur-md ${
          motionEnabled ? "animate-ticket-float-3d" : ""
        }`}
        style={{ transformStyle: "preserve-3d" }}
      >
        <div className="mb-1.5 flex items-center justify-between text-[9px] font-extrabold tracking-wider text-cyan-200">
          <span>STAGEPASS VIP</span>
          <span className="size-2 rounded-full bg-emerald-400" />
        </div>
        <div className="h-1.5 w-20 rounded-full bg-white/30" />
        <div className="mt-1.5 h-1.5 w-12 rounded-full bg-fuchsia-300/40" />
      </div>
    </div>
  );
}

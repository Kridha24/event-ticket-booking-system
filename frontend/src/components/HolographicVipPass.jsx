import { useRef } from "react";
import TicketQrSvg from "./TicketQrSvg";

/**
 * Interactive 3D tilting Holographic VIP Ticket Pass for the AuthPage showcase.
 * Uses rAF + DOM refs for 60fps tilt & iridescent sheen with zero React re-renders.
 */
export default function HolographicVipPass({ isLight = false }) {
  const cardRef = useRef(null);
  const sheenRef = useRef(null);
  const rafRef = useRef(0);

  const handleMouseMove = (e) => {
    if (
      typeof window !== "undefined" &&
      window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches
    ) {
      return;
    }
    if (!cardRef.current) return;
    const rect = cardRef.current.getBoundingClientRect();
    if (!rect.width || !rect.height) return;

    const px = (e.clientX - rect.left) / rect.width;
    const py = (e.clientY - rect.top) / rect.height;
    const rotateY = ((px - 0.5) * 18).toFixed(2);
    const rotateX = ((0.5 - py) * 14).toFixed(2);

    cancelAnimationFrame(rafRef.current);
    rafRef.current = requestAnimationFrame(() => {
      if (cardRef.current) {
        cardRef.current.style.transform = `perspective(1100px) rotateX(${rotateX}deg) rotateY(${rotateY}deg) translateZ(14px)`;
      }
      if (sheenRef.current) {
        sheenRef.current.style.opacity = "1";
        sheenRef.current.style.background = `radial-gradient(circle at ${(px * 100).toFixed(1)}% ${(py * 100).toFixed(1)}%, rgb(34 211 238 / 0.28), rgb(217 70 239 / 0.18) 36%, rgb(251 191 36 / 0.12) 58%, transparent 74%)`;
      }
    });
  };

  const handleMouseLeave = () => {
    cancelAnimationFrame(rafRef.current);
    if (cardRef.current) {
      cardRef.current.style.transform =
        "perspective(1100px) rotateX(4deg) rotateY(-8deg) translateZ(0px)";
    }
    if (sheenRef.current) {
      sheenRef.current.style.opacity = "0.45";
    }
  };

  return (
    <div className="[perspective:1100px]">
      <div
        ref={cardRef}
        data-testid="holographic-vip-pass"
        onMouseMove={handleMouseMove}
        onMouseLeave={handleMouseLeave}
        style={{
          transformStyle: "preserve-3d",
          transform: "perspective(1100px) rotateX(4deg) rotateY(-8deg) translateZ(0px)",
        }}
        className={`relative w-full max-w-[430px] overflow-hidden rounded-3xl border p-5 transition-transform duration-200 ease-out will-change-transform ${
          isLight
            ? "border-indigo-200/90 bg-white/92 text-slate-900 shadow-[0_24px_55px_rgb(79_70_229/0.16)]"
            : "border-white/20 bg-linear-to-br from-slate-900/95 via-indigo-950/90 to-slate-900/95 text-white shadow-[0_28px_65px_rgb(0_0_0/0.65)]"
        }`}
      >
        {/* Iridescent holographic sheen */}
        <div
          ref={sheenRef}
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 opacity-45 transition-opacity duration-300"
          style={{
            background:
              "radial-gradient(circle at 28% 24%, rgb(34 211 238 / 0.24), rgb(217 70 239 / 0.14) 40%, rgb(251 191 36 / 0.08) 62%, transparent 78%)",
          }}
        />

        <div className="relative flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex-1">
            <div className="flex items-center gap-2">
              <span className="rounded-full bg-linear-to-r from-amber-400 via-fuchsia-500 to-cyan-400 px-2.5 py-0.5 text-[10px] font-black tracking-widest text-slate-950 uppercase">
                STAGEPASS · VIP ACCESS
              </span>
              <span className="size-2 animate-pulse rounded-full bg-emerald-400" />
            </div>

            <h3 className="font-display mt-2.5 text-lg font-black tracking-tight">
              Aurora World Tour · Live
            </h3>
            <p className={`text-xs ${isLight ? "text-slate-600" : "text-slate-300"}`}>
              DY Patil Stadium, Mumbai · Front Row
            </p>

            <div className="mt-3 inline-block rounded-lg border border-cyan-400/30 bg-cyan-500/10 px-2.5 py-1 font-mono text-[11px] font-bold tracking-wider text-cyan-300">
              SECTION A1 · ROW 1 · SEAT 12
            </div>
          </div>

          {/* Perforated stub divider + QR */}
          <div
            className={`flex shrink-0 items-center justify-center border-t border-dashed pt-3 sm:border-t-0 sm:border-l sm:pt-0 sm:pl-4 ${
              isLight ? "border-slate-300" : "border-white/20"
            }`}
          >
            <div className="scale-90">
              <TicketQrSvg seed="STAGEPASS-VIP-DEMO-A1" />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

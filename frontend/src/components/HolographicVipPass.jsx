import { useRef } from "react";
import TicketQrSvg from "./TicketQrSvg";

/**
 * 3D Holographic VIP Ticket Pass with notched perforation cutouts,
 * iridescent cyan/magenta/gold glow, and rAF pointer tracking.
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
    const rotateY = ((px - 0.5) * 20).toFixed(2);
    const rotateX = ((0.5 - py) * 16).toFixed(2);

    cancelAnimationFrame(rafRef.current);
    rafRef.current = requestAnimationFrame(() => {
      if (cardRef.current) {
        cardRef.current.style.transform = `perspective(1100px) rotateX(${rotateX}deg) rotateY(${rotateY}deg) rotateZ(-4deg) translateZ(16px)`;
      }
      if (sheenRef.current) {
        sheenRef.current.style.opacity = "1";
        sheenRef.current.style.background = `radial-gradient(circle at ${(px * 100).toFixed(1)}% ${(py * 100).toFixed(1)}%, rgb(34 211 238 / 0.34), rgb(217 70 239 / 0.22) 38%, rgb(251 191 36 / 0.14) 60%, transparent 76%)`;
      }
    });
  };

  const handleMouseLeave = () => {
    cancelAnimationFrame(rafRef.current);
    if (cardRef.current) {
      cardRef.current.style.transform =
        "perspective(1100px) rotateX(8deg) rotateY(10deg) rotateZ(-6deg) translateZ(0px)";
    }
    if (sheenRef.current) {
      sheenRef.current.style.opacity = "0.55";
    }
  };

  return (
    <div className="my-4 flex justify-center [perspective:1100px]">
      <div
        ref={cardRef}
        data-testid="holographic-vip-pass"
        onMouseMove={handleMouseMove}
        onMouseLeave={handleMouseLeave}
        style={{
          transformStyle: "preserve-3d",
          transform: "perspective(1100px) rotateX(8deg) rotateY(10deg) rotateZ(-6deg) translateZ(0px)",
        }}
        className={`relative w-full max-w-[430px] rounded-[24px] p-[2px] transition-transform duration-200 ease-out will-change-transform ${
          isLight
            ? "bg-linear-to-r from-cyan-400 via-indigo-400 to-fuchsia-400 shadow-[0_28px_60px_rgb(79_70_229/0.25)]"
            : "bg-linear-to-r from-cyan-300/90 via-indigo-400/85 to-fuchsia-400/90 shadow-[0_32px_70px_rgb(0_0_0/0.8),0_0_55px_rgb(56_189_248/0.28),0_0_45px_rgb(217_70_239/0.28)]"
        }`}
      >
        <div
          className={`relative overflow-hidden rounded-[22px] px-6 py-5 backdrop-blur-xl ${
            isLight
              ? "bg-white/90 text-slate-900"
              : "bg-linear-to-br from-[#121933]/85 via-[#1b1f44]/80 to-[#231942]/85 text-white"
          }`}
        >
          {/* Iridescent holographic sheen */}
          <div
            ref={sheenRef}
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 opacity-55 transition-opacity duration-300"
            style={{
              background:
                "radial-gradient(circle at 26% 24%, rgb(34 211 238 / 0.28), rgb(217 70 239 / 0.18) 42%, rgb(251 191 36 / 0.1) 66%, transparent 80%)",
            }}
          />

          <div className="relative flex items-center justify-between gap-4">
            {/* Left main ticket body */}
            <div className="flex-1 text-left">
              <div className="font-display text-xl font-black tracking-wide sm:text-2xl">
                STAGEPASS
              </div>
              <div
                className={`text-xs font-extrabold tracking-[0.22em] uppercase ${
                  isLight ? "text-indigo-600" : "text-cyan-200"
                }`}
              >
                VIP ACCESS
              </div>

              <div className="mt-4 grid grid-cols-3 gap-2 border-t border-white/15 pt-3">
                <div>
                  <span
                    className={`block text-[9px] font-bold tracking-wider uppercase ${
                      isLight ? "text-slate-500" : "text-slate-400"
                    }`}
                  >
                    SECTION
                  </span>
                  <strong className="font-display text-base font-black">A1</strong>
                </div>
                <div>
                  <span
                    className={`block text-[9px] font-bold tracking-wider uppercase ${
                      isLight ? "text-slate-500" : "text-slate-400"
                    }`}
                  >
                    ROW
                  </span>
                  <strong className="font-display text-base font-black">1</strong>
                </div>
                <div>
                  <span
                    className={`block text-[9px] font-bold tracking-wider uppercase ${
                      isLight ? "text-slate-500" : "text-slate-400"
                    }`}
                  >
                    SEAT
                  </span>
                  <strong className="font-display text-base font-black">12</strong>
                </div>
              </div>
            </div>

            {/* Perforated notched divider + QR */}
            <div
              className={`relative flex shrink-0 items-center justify-center border-l-2 border-dashed pl-4 ${
                isLight ? "border-slate-300" : "border-white/25"
              }`}
            >
              <span
                aria-hidden="true"
                className={`absolute -top-7 -left-[10px] size-4 rounded-full ${
                  isLight ? "bg-indigo-100" : "bg-[#090d1c]"
                }`}
              />
              <span
                aria-hidden="true"
                className={`absolute -bottom-7 -left-[10px] size-4 rounded-full ${
                  isLight ? "bg-indigo-100" : "bg-[#090d1c]"
                }`}
              />
              <div className="rounded-xl bg-white p-1.5 shadow-inner">
                <TicketQrSvg seed="STAGEPASS-VIP-DEMO-A1" />
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

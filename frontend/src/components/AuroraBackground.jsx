import { useEffect, useRef } from "react";

export const THEME_PALETTES = {
  aurora: {
    name: "Aurora Neon",
    preview: "from-indigo-500 via-fuchsia-500 to-cyan-400",
    orb1: "bg-indigo-600/30",
    orb2: "bg-fuchsia-500/28",
    orb3: "bg-cyan-400/22",
    orb4: "bg-violet-500/24",
  },
  ocean: {
    name: "Cyber Ocean",
    preview: "from-cyan-400 via-sky-500 to-blue-600",
    orb1: "bg-cyan-500/30",
    orb2: "bg-blue-600/28",
    orb3: "bg-teal-400/24",
    orb4: "bg-indigo-500/22",
  },
  sunset: {
    name: "Sunset Ember",
    preview: "from-amber-500 via-rose-500 to-purple-600",
    orb1: "bg-rose-500/30",
    orb2: "bg-amber-500/26",
    orb3: "bg-purple-600/25",
    orb4: "bg-pink-500/22",
  },
  emerald: {
    name: "Emerald Pulse",
    preview: "from-emerald-400 via-teal-500 to-cyan-500",
    orb1: "bg-emerald-500/28",
    orb2: "bg-teal-400/26",
    orb3: "bg-sky-500/22",
    orb4: "bg-lime-400/18",
  },
};

/**
 * High-FPS scroll-reactive aurora backdrop.
 * Mutates GPU-composited `transform: translate3d(...)` via refs so scrolling
 * causes zero React re-renders.
 */
export default function AuroraBackground({
  theme = "aurora",
  colorMode = "dark",
  motionEnabled = true,
}) {
  const orb1Ref = useRef(null);
  const orb2Ref = useRef(null);
  const orb3Ref = useRef(null);
  const orb4Ref = useRef(null);
  const palette = THEME_PALETTES[theme] ?? THEME_PALETTES.aurora;

  useEffect(() => {
    const applyTransforms = (scrollY) => {
      const y1 = motionEnabled ? scrollY * 0.14 : 0;
      const y2 = motionEnabled ? scrollY * -0.11 : 0;
      const y3 = motionEnabled ? scrollY * 0.08 : 0;
      const rot = motionEnabled ? (scrollY * 0.025) % 360 : 0;

      if (orb1Ref.current) {
        orb1Ref.current.style.transform = `translate3d(${Math.sin(scrollY * 0.003) * 35}px, ${y1}px, 0) rotate(${rot}deg)`;
      }
      if (orb2Ref.current) {
        orb2Ref.current.style.transform = `translate3d(${Math.cos(scrollY * 0.003) * -30}px, ${y2}px, 0)`;
      }
      if (orb3Ref.current) {
        orb3Ref.current.style.transform = `translate3d(${Math.sin(scrollY * 0.0025) * 45}px, ${y3}px, 0)`;
      }
      if (orb4Ref.current) {
        orb4Ref.current.style.transform = `translate3d(${Math.cos(scrollY * 0.002) * 30}px, ${-y1 * 0.5}px, 0)`;
      }
    };

    applyTransforms(motionEnabled ? window.scrollY || 0 : 0);
    if (!motionEnabled) return undefined;

    let raf = 0;
    const onScroll = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => applyTransforms(window.scrollY || 0));
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("scroll", onScroll);
    };
  }, [motionEnabled]);

  const isLight = colorMode === "light";

  return (
    <div
      aria-hidden="true"
      className={`pointer-events-none fixed inset-0 -z-10 overflow-hidden transition-colors duration-500 ${
        isLight ? "bg-[#f8fafc]" : "bg-ink-950"
      }`}
    >
      <div
        ref={orb1Ref}
        className={`absolute -top-32 -left-28 h-[480px] w-[480px] rounded-full blur-[120px] will-change-transform transition-colors duration-700 ${palette.orb1} ${isLight ? "opacity-55" : ""} ${motionEnabled ? "animate-float-slow" : ""}`}
      />
      <div
        ref={orb2Ref}
        className={`absolute top-12 -right-24 h-[440px] w-[440px] rounded-full blur-[120px] will-change-transform transition-colors duration-700 ${palette.orb2} ${isLight ? "opacity-50" : ""}`}
      />
      <div
        ref={orb3Ref}
        className={`absolute top-[45%] left-[25%] h-[380px] w-[380px] rounded-full blur-[130px] will-change-transform transition-colors duration-700 ${palette.orb3} ${isLight ? "opacity-45" : ""}`}
      />
      <div
        ref={orb4Ref}
        className={`absolute -bottom-32 right-[15%] h-[420px] w-[420px] rounded-full blur-[130px] will-change-transform transition-colors duration-700 ${palette.orb4} ${isLight ? "opacity-45" : ""}`}
      />
      <div
        className={`absolute inset-0 [background-size:28px_28px] ${
          isLight
            ? "bg-[radial-gradient(rgb(15_23_42/0.05)_1px,transparent_1px)] opacity-70"
            : "bg-[radial-gradient(rgb(255_255_255/0.04)_1px,transparent_1px)] opacity-60"
        }`}
      />
    </div>
  );
}

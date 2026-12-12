import { useEffect, useState } from "react";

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
 * Scroll-reactive, colorful multi-layer aurora backdrop.
 * Translates and rotates background orbs smoothly as the user scrolls.
 */
export default function AuroraBackground({ theme = "aurora", motionEnabled = true }) {
  const [scrollY, setScrollY] = useState(0);
  const palette = THEME_PALETTES[theme] ?? THEME_PALETTES.aurora;

  useEffect(() => {
    if (!motionEnabled) {
      setScrollY(0);
      return;
    }
    let raf = 0;
    const onScroll = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => setScrollY(window.scrollY || 0));
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("scroll", onScroll);
    };
  }, [motionEnabled]);

  const drift1 = motionEnabled ? scrollY * 0.14 : 0;
  const drift2 = motionEnabled ? scrollY * -0.11 : 0;
  const drift3 = motionEnabled ? scrollY * 0.08 : 0;
  const rot = motionEnabled ? (scrollY * 0.025) % 360 : 0;

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 -z-10 overflow-hidden bg-ink-950"
    >
      {/* Top-left primary orb */}
      <div
        className={`absolute -top-32 -left-28 h-[480px] w-[480px] rounded-full blur-[120px] transition-colors duration-700 ${palette.orb1} ${motionEnabled ? "animate-float-slow" : ""}`}
        style={{
          transform: `translate3d(${Math.sin(scrollY * 0.003) * 35}px, ${drift1}px, 0) rotate(${rot}deg)`,
        }}
      />
      {/* Top-right secondary orb */}
      <div
        className={`absolute top-12 -right-24 h-[440px] w-[440px] rounded-full blur-[120px] transition-colors duration-700 ${palette.orb2}`}
        style={{
          transform: `translate3d(${Math.cos(scrollY * 0.003) * -30}px, ${drift2}px, 0)`,
        }}
      />
      {/* Mid-page cyan/teal glow */}
      <div
        className={`absolute top-[45%] left-[25%] h-[380px] w-[380px] rounded-full blur-[130px] transition-colors duration-700 ${palette.orb3}`}
        style={{
          transform: `translate3d(${Math.sin(scrollY * 0.0025) * 45}px, ${drift3}px, 0)`,
        }}
      />
      {/* Bottom-right accent glow */}
      <div
        className={`absolute -bottom-32 right-[15%] h-[420px] w-[420px] rounded-full blur-[130px] transition-colors duration-700 ${palette.orb4}`}
        style={{
          transform: `translate3d(${Math.cos(scrollY * 0.002) * 30}px, ${-drift1 * 0.5}px, 0)`,
        }}
      />
      {/* Subtle dot-grid texture for depth */}
      <div className="absolute inset-0 bg-[radial-gradient(rgb(255_255_255/0.04)_1px,transparent_1px)] [background-size:28px_28px] opacity-60" />
    </div>
  );
}

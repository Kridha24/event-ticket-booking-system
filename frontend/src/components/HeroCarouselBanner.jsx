import { useEffect, useState } from "react";
import { getEventBannerImage } from "../lib/eventArtwork";
import { formatEventDate, formatINR } from "../lib/format";

/**
 * BookMyShow-style floating 3-card peek hero carousel:
 * Displays an active center featured banner with an Electric Lime border,
 * flanked on desktop by peeking left/right adjacent banners, with < > arrows,
 * animated progress indicator bars, and 5s auto-advance (paused on hover).
 */
export default function HeroCarouselBanner({
  events = [],
  motionEnabled = true,
  colorMode = "dark",
  onSelect,
}) {
  const slides = events.slice(0, 5);
  const [activeIdx, setActiveIdx] = useState(0);
  const [paused, setPaused] = useState(false);
  const isLight = colorMode === "light";

  const count = slides.length;
  const safeIdx = count > 0 ? activeIdx % count : 0;

  useEffect(() => {
    if (count <= 1 || paused || !motionEnabled) return undefined;
    if (
      typeof window !== "undefined" &&
      window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches
    ) {
      return undefined;
    }
    const timer = setInterval(() => {
      setActiveIdx((prev) => (prev + 1) % count);
    }, 4000);
    return () => clearInterval(timer);
  }, [count, paused, motionEnabled]);

  if (count === 0) return null;

  const prevIdx = (safeIdx - 1 + count) % count;
  const nextIdx = (safeIdx + 1) % count;
  const current = slides[safeIdx];
  const prevSlide = slides[prevIdx];
  const nextSlide = slides[nextIdx];

  const goPrev = () => setActiveIdx((prev) => (prev - 1 + count) % count);
  const goNext = () => setActiveIdx((prev) => (prev + 1) % count);

  return (
    <section
      aria-label="Featured events carousel"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      className="relative mb-8 overflow-hidden py-2"
    >
      <div className="relative mx-auto flex max-w-7xl items-center justify-center gap-4">
        {/* Left Peek Card (Desktop) */}
        {count > 1 && (
          <button
            type="button"
            aria-label={`Previous featured event: ${prevSlide.name}`}
            onClick={goPrev}
            className="dark-surface group relative hidden h-[260px] w-44 shrink-0 overflow-hidden rounded-2xl border border-white/10 opacity-55 transition-all duration-500 hover:opacity-85 lg:block xl:w-64"
          >
            <img
              src={getEventBannerImage(prevSlide.category)}
              alt={prevSlide.name}
              className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
            />
            <div className="absolute inset-0 bg-linear-to-t from-[#080d1a] via-[#080d1a]/50 to-transparent" />
            <div className="absolute inset-x-4 bottom-4 text-left">
              <span className="text-[10px] font-bold tracking-wider text-lime-400 uppercase">
                {prevSlide.category}
              </span>
              <p className="font-display line-clamp-2 text-sm font-bold text-white">
                {prevSlide.name}
              </p>
            </div>
          </button>
        )}

        {/* Active Center Featured Banner */}
        <div
          className={`dark-surface relative h-[280px] w-full flex-1 overflow-hidden rounded-[22px] border-2 border-lime-400/80 transition-all duration-500 sm:h-[310px] ${
            isLight
              ? "shadow-[0_20px_50px_rgb(15_23_42/0.16)]"
              : "shadow-[0_24px_60px_rgb(132_204_22/0.18)]"
          }`}
        >
          <img
            src={getEventBannerImage(current.category)}
            alt={current.name}
            className="h-full w-full object-cover transition-transform duration-700"
          />
          <div className="absolute inset-0 bg-linear-to-r from-[#080d1a]/95 via-[#080d1a]/70 to-transparent" />

          <div className="absolute inset-0 flex flex-col justify-between p-6 sm:p-8">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-rose-500 px-3 py-1 text-[10px] font-black tracking-wider text-white uppercase shadow-sm">
                <span className="size-1.5 animate-pulse rounded-full bg-white" />
                ((•)) LIVE
              </span>
              <span className="rounded-full bg-lime-400 px-2.5 py-1 text-[10px] font-black tracking-wider text-[#080d1a] uppercase">
                Promoted
              </span>
              <span className="rounded-full border border-lime-400/40 bg-lime-400/15 px-3 py-1 text-[10px] font-extrabold tracking-wider text-lime-300 uppercase backdrop-blur-md">
                {current.category} · {current.event_code}
              </span>
            </div>

            <div className="max-w-xl text-left">
              <h2 className="font-display text-2xl leading-tight font-black tracking-tight text-white sm:text-3xl lg:text-4xl">
                {current.name}
              </h2>
              <p className="mt-1.5 text-xs font-medium text-slate-300 sm:text-sm">
                {formatEventDate(current.date_time)} · {current.venue}
              </p>

              <div className="mt-4 flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={() => onSelect?.(current)}
                  className="rounded-full bg-lime-400 px-5 py-2 text-xs font-black text-[#080d1a] shadow-[0_6px_20px_rgb(132_204_22/0.35)] transition hover:bg-lime-300 sm:text-sm"
                >
                  Book Now · From {formatINR(current.ticket_price)} →
                </button>
                <span className="rounded-full border border-white/20 bg-white/10 px-3 py-1.5 text-xs font-bold text-white backdrop-blur-md">
                  {current.seats_available > 0
                    ? `${current.seats_available} seats left`
                    : "Sold Out"}
                </span>
              </div>
            </div>
          </div>

          {/* Floating Circular < and > Arrow Buttons */}
          {count > 1 && (
            <>
              <button
                type="button"
                aria-label="Previous slide"
                onClick={goPrev}
                className="absolute top-1/2 left-3 grid size-9 -translate-y-1/2 place-items-center rounded-full border border-white/20 bg-[#080d1a]/75 text-sm font-bold text-white backdrop-blur-md transition hover:border-lime-400 hover:bg-lime-400 hover:text-[#080d1a]"
              >
                ‹
              </button>
              <button
                type="button"
                aria-label="Next slide"
                onClick={goNext}
                className="absolute top-1/2 right-3 grid size-9 -translate-y-1/2 place-items-center rounded-full border border-white/20 bg-[#080d1a]/75 text-sm font-bold text-white backdrop-blur-md transition hover:border-lime-400 hover:bg-lime-400 hover:text-[#080d1a]"
              >
                ›
              </button>
            </>
          )}
        </div>

        {/* Right Peek Card (Desktop) */}
        {count > 1 && (
          <button
            type="button"
            aria-label={`Next featured event: ${nextSlide.name}`}
            onClick={goNext}
            className="dark-surface group relative hidden h-[260px] w-44 shrink-0 overflow-hidden rounded-2xl border border-white/10 opacity-55 transition-all duration-500 hover:opacity-85 lg:block xl:w-64"
          >
            <img
              src={getEventBannerImage(nextSlide.category)}
              alt={nextSlide.name}
              className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
            />
            <div className="absolute inset-0 bg-linear-to-t from-[#080d1a] via-[#080d1a]/50 to-transparent" />
            <div className="absolute inset-x-4 bottom-4 text-left">
              <span className="text-[10px] font-bold tracking-wider text-lime-400 uppercase">
                {nextSlide.category}
              </span>
              <p className="font-display line-clamp-2 text-sm font-bold text-white">
                {nextSlide.name}
              </p>
            </div>
          </button>
        )}
      </div>

      {/* Bottom Progress Indicator Bars */}
      {count > 1 && (
        <div className="mt-3 flex items-center justify-center gap-2" role="tablist" aria-label="Carousel slides">
          {slides.map((slide, idx) => (
            <button
              key={slide.id}
              type="button"
              aria-label={`Go to slide ${idx + 1}: ${slide.name}`}
              aria-selected={idx === safeIdx}
              onClick={() => setActiveIdx(idx)}
              className={`h-1.5 rounded-full transition-all duration-300 ${
                idx === safeIdx
                  ? "w-8 bg-lime-400"
                  : isLight
                    ? "w-2.5 bg-slate-300 hover:bg-slate-400"
                    : "w-2.5 bg-white/25 hover:bg-white/45"
              }`}
            />
          ))}
        </div>
      )}
    </section>
  );
}

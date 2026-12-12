import { useRef, useState } from "react";
import { formatINR } from "../lib/format";

/**
 * Interactive 3D Perspective Seat & Table Selector.
 * Adapts layout geometry for Cinema/Theatre, Stadium/Concerts, and Dining/Cafes,
 * with Electric Lime selection state and full Dark/Light theme parity.
 */
export default function SeatMap3D({
  layout,
  selectedTierName,
  selectedSeats = [],
  onToggleSeat,
  colorMode = "dark",
  disabled = false,
}) {
  const stageRef = useRef(null);
  const rafRef = useRef(0);
  const [hoveredSeat, setHoveredSeat] = useState(null);
  const isLight = colorMode === "light";

  if (!layout || !Array.isArray(layout.zones) || layout.zones.length === 0) {
    return null;
  }

  const bookedSet = new Set((layout.booked_seats || []).map((s) => s.toUpperCase()));
  const heldSet = new Set((layout.held_seats || []).map((s) => s.toUpperCase()));
  const selectedSet = new Set(selectedSeats.map((s) => s.toUpperCase()));

  const handleMouseMove = (e) => {
    if (
      typeof window !== "undefined" &&
      window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches
    ) {
      return;
    }
    if (!stageRef.current) return;
    const rect = stageRef.current.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const px = (e.clientX - rect.left) / rect.width;
    const py = (e.clientY - rect.top) / rect.height;
    const rotY = ((px - 0.5) * 6).toFixed(2);
    const rotX = ((0.5 - py) * 5).toFixed(2);
    cancelAnimationFrame(rafRef.current);
    rafRef.current = requestAnimationFrame(() => {
      if (stageRef.current) {
        stageRef.current.style.transform = `perspective(1100px) rotateX(${rotX}deg) rotateY(${rotY}deg)`;
      }
    });
  };

  const handleMouseLeave = () => {
    cancelAnimationFrame(rafRef.current);
    setHoveredSeat(null);
    if (stageRef.current) {
      stageRef.current.style.transform = "perspective(1100px) rotateX(4deg) rotateY(0deg)";
    }
  };

  const isDining = layout.layout_type === "dining";

  return (
    <div
      className={`rounded-2xl border p-4 sm:p-5 ${
        isLight
          ? "border-slate-200 bg-white text-slate-900 shadow-xs"
          : "border-white/10 bg-[#080d1a]/80 text-white"
      }`}
    >
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div>
          <div className="flex items-center gap-2">
            <h3 className="font-display text-base font-extrabold">
              {isDining ? "3D Table & Lounge Map" : "3D Interactive Seat Map"}
            </h3>
            <span
              data-testid="seatmap-unit-badge"
              className="rounded-full border border-lime-400/40 bg-lime-400/15 px-2.5 py-0.5 text-[10px] font-black tracking-wider text-lime-400 uppercase"
            >
              {layout.seat_unit || "Seat"}
            </span>
          </div>
          <p className={`text-xs ${isLight ? "text-slate-500" : "text-slate-400"}`}>
            Click seats to lock them for 5 minutes with atomic row-level reservation.
          </p>
        </div>

        {/* Legend */}
        <div className="flex flex-wrap items-center gap-3 text-[11px] font-semibold">
          <span className="inline-flex items-center gap-1.5">
            <span
              className={`inline-block size-3 rounded-xs border ${
                isLight ? "border-slate-300 bg-slate-100" : "border-white/25 bg-white/10"
              }`}
            />
            Available
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="inline-block size-3 rounded-xs bg-lime-400" />
            Selected
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="inline-block size-3 rounded-xs bg-amber-400/80" />
            Locked
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="inline-block size-3 rounded-xs bg-slate-600/50" />
            Sold
          </span>
        </div>
      </div>

      {/* Hover Tooltip */}
      <div className="mb-3 min-h-[24px] text-center">
        {hoveredSeat ? (
          <span className="inline-flex items-center gap-2 rounded-full border border-lime-400/40 bg-lime-400/15 px-3 py-0.5 text-[11px] font-bold text-lime-400">
            Row {hoveredSeat.row} · {isDining ? "Table" : "Seat"} {hoveredSeat.col} ·{" "}
            {hoveredSeat.tier} · {formatINR(hoveredSeat.price)}
          </span>
        ) : (
          <span className={`text-[11px] ${isLight ? "text-slate-400" : "text-slate-500"}`}>
            Hover any {isDining ? "table" : "seat"} to inspect pricing &amp; location
          </span>
        )}
      </div>

      {/* 3D Perspective Stage */}
      <div className="[perspective:1100px]">
        <div
          ref={stageRef}
          data-testid="seatmap-3d-stage"
          onMouseMove={handleMouseMove}
          onMouseLeave={handleMouseLeave}
          style={{
            transformStyle: "preserve-3d",
            transform: "perspective(1100px) rotateX(4deg) rotateY(0deg)",
          }}
          className="transition-transform duration-200 ease-out will-change-transform"
        >
          {/* Screen / Stage / Window Arc */}
          <div className="mb-6 flex flex-col items-center">
            <div
              className={`h-2.5 w-3/4 rounded-t-full bg-linear-to-r from-cyan-400 via-lime-400 to-fuchsia-400 shadow-[0_6px_22px_rgb(132_204_22/0.35)]`}
            />
            <span
              className={`mt-1.5 text-[10px] font-black tracking-[0.2em] uppercase ${
                isLight ? "text-slate-500" : "text-slate-400"
              }`}
            >
              {layout.screen_label}
            </span>
          </div>

          {/* Tier Zones */}
          <div className="flex flex-col gap-5">
            {layout.zones.map((zone) => {
              const isZoneActive =
                !selectedTierName ||
                zone.tier_name === selectedTierName ||
                zone.tier_name === "Standard";
              return (
                <div
                  key={zone.tier_name}
                  className={`rounded-xl border p-3 transition ${
                    isZoneActive
                      ? isLight
                        ? "border-slate-200 bg-slate-50/70"
                        : "border-white/10 bg-white/[0.03]"
                      : "border-transparent opacity-55"
                  }`}
                >
                  <div className="mb-2.5 flex items-center justify-between text-xs">
                    <span className="font-bold">
                      {zone.tier_name}{" "}
                      <span className="text-lime-400">· {formatINR(zone.price)}</span>
                    </span>
                    <span className={isLight ? "text-slate-500" : "text-slate-400"}>
                      {zone.seats_available} left
                    </span>
                  </div>

                  <div className="flex flex-col items-center gap-2 overflow-x-auto py-1">
                    {zone.rows.map((row) => (
                      <div key={row} className="flex items-center gap-1.5">
                        <span
                          className={`w-5 text-center text-[10px] font-bold ${
                            isLight ? "text-slate-400" : "text-slate-500"
                          }`}
                        >
                          {row}
                        </span>
                        {Array.from({ length: zone.seats_per_row }, (_, idx) => {
                          const col = idx + 1;
                          const label = `${zone.seat_prefix}-${row}${col}`;
                          const isSold = bookedSet.has(label);
                          const isSelected = selectedSet.has(label);
                          const isHeld = !isSelected && heldSet.has(label);
                          const isAisle =
                            zone.seats_per_row >= 6 && col === Math.floor(zone.seats_per_row / 2);

                          return (
                            <button
                              key={label}
                              type="button"
                              disabled={disabled || isSold || isHeld}
                              aria-pressed={isSelected}
                              aria-label={
                                isSold
                                  ? `Seat ${label} Sold`
                                  : isHeld
                                    ? `Seat ${label} Locked`
                                    : `Seat ${label}`
                              }
                              onMouseEnter={() =>
                                setHoveredSeat({
                                  row,
                                  col,
                                  tier: zone.tier_name,
                                  price: zone.price,
                                })
                              }
                              onClick={() => onToggleSeat(label, zone)}
                              className={`grid place-items-center rounded-lg border text-[10px] font-extrabold transition-all duration-150 ${
                                isDining ? "h-8 min-w-[44px] px-2" : "size-7 sm:size-8"
                              } ${isAisle ? "mr-3" : ""} ${
                                isSold
                                  ? "cursor-not-allowed border-slate-700/40 bg-slate-700/30 text-slate-500 line-through"
                                  : isHeld
                                    ? "cursor-not-allowed border-amber-400/40 bg-amber-400/20 text-amber-300"
                                    : isSelected
                                      ? "scale-105 border-lime-300 bg-lime-400 text-[#080d1a] shadow-[0_0_16px_rgb(132_204_22/0.55)]"
                                      : isLight
                                        ? "border-slate-300 bg-white text-slate-700 hover:-translate-y-0.5 hover:border-lime-600"
                                        : "border-white/20 bg-white/8 text-slate-200 hover:-translate-y-0.5 hover:border-lime-400"
                              }`}
                            >
                              {isSold ? "×" : isHeld ? "🔒" : isDining ? `${row}${col}` : col}
                            </button>
                          );
                        })}
                      </div>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}

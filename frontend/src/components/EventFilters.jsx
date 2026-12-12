import { EVENT_CATEGORIES } from "../lib/events";
import { EMPTY_FILTERS, hasActiveFilters } from "../lib/filters";
import { INPUT_CLASS } from "./ui/Field";

const SMALL_INPUT = `${INPUT_CLASS} bg-white/5`;

const CATEGORY_META = {
  All: { emoji: "✨", tone: "from-indigo-500 to-fuchsia-500" },
  Concert: { emoji: "🎵", tone: "from-purple-500 to-pink-500" },
  Conference: { emoji: "🎙️", tone: "from-sky-500 to-cyan-500" },
  Sports: { emoji: "🏆", tone: "from-emerald-500 to-teal-500" },
  Theatre: { emoji: "🎭", tone: "from-rose-500 to-amber-500" },
  Comedy: { emoji: "😂", tone: "from-amber-500 to-orange-500" },
  Tech: { emoji: "💻", tone: "from-cyan-500 to-indigo-500" },
};

/**
 * Split filter bar:
 * - Left: Category chips with colorful icons
 * - Right: Compact multi-field search box (name, venue, price, dates)
 */
export default function EventFilters({ filters, onChange }) {
  const set = (key) => (e) => onChange({ ...filters, [key]: e.target.value });

  return (
    <div className="mb-7 flex w-full flex-col gap-4 xl:flex-row xl:items-center xl:justify-between">
      <div className="flex flex-wrap items-center justify-start gap-2">
        {["All", ...EVENT_CATEGORIES].map((cat) => {
          const active = filters.category === cat;
          const meta = CATEGORY_META[cat] ?? CATEGORY_META.All;
          return (
            <button
              key={cat}
              type="button"
              aria-pressed={active}
              onClick={() => onChange({ ...filters, category: cat })}
              className={`inline-flex items-center gap-1.5 rounded-full border px-3.5 py-2 text-xs font-bold transition-all duration-200 hover:-translate-y-0.5 ${
                active
                  ? `border-transparent bg-linear-to-r ${meta.tone} text-white shadow-[0_6px_18px_rgb(217_70_239/0.35)]`
                  : "border-white/10 bg-white/5 text-slate-200 hover:border-purple-400/50 hover:bg-white/10"
              }`}
            >
              <span aria-hidden="true" className="text-sm leading-none">
                {meta.emoji}
              </span>
              <span>{cat}</span>
            </button>
          );
        })}
        {hasActiveFilters(filters) && (
          <button
            type="button"
            onClick={() => onChange(EMPTY_FILTERS)}
            className="rounded-full px-2.5 py-1.5 text-xs font-bold text-purple-300 underline-offset-4 hover:underline"
          >
            Clear
          </button>
        )}
      </div>

      <div className="grid grid-cols-2 gap-2 rounded-2xl border border-purple-500/35 bg-ink-850/85 p-2 shadow-[0_0_28px_rgb(168_85_247/0.18)] sm:grid-cols-3 lg:grid-cols-6 xl:w-[640px] xl:shrink-0">
        <input
          type="search"
          aria-label="Search by event name"
          placeholder="Event name..."
          value={filters.name}
          onChange={set("name")}
          className={`${SMALL_INPUT} col-span-2 sm:col-span-1 lg:col-span-2`}
        />
        <input
          type="search"
          aria-label="Search by venue"
          placeholder="City / Venue..."
          value={filters.venue}
          onChange={set("venue")}
          className={SMALL_INPUT}
        />
        <input
          type="number"
          min="0"
          aria-label="Minimum price"
          placeholder="Min ₹"
          value={filters.minPrice}
          onChange={set("minPrice")}
          className={SMALL_INPUT}
        />
        <input
          type="number"
          min="0"
          aria-label="Maximum price"
          placeholder="Max ₹"
          value={filters.maxPrice}
          onChange={set("maxPrice")}
          className={SMALL_INPUT}
        />
        <input
          type="date"
          aria-label="From date"
          title="From date"
          value={filters.startDate}
          onChange={set("startDate")}
          className={SMALL_INPUT}
        />
        <input
          type="date"
          aria-label="To date"
          title="To date"
          value={filters.endDate}
          onChange={set("endDate")}
          className={`${SMALL_INPUT} col-span-2 sm:col-span-1`}
        />
      </div>
    </div>
  );
}

import { EVENT_CATEGORIES } from "../lib/events";
import { EMPTY_FILTERS, hasActiveFilters } from "../lib/filters";
import { INPUT_CLASS } from "./ui/Field";

const SMALL_INPUT = `${INPUT_CLASS} bg-white/5`;

/** Search box + category chips. Fully controlled by the parent. */
export default function EventFilters({ filters, onChange }) {
  const set = (key) => (e) => onChange({ ...filters, [key]: e.target.value });

  return (
    <>
      <div className="mx-auto grid w-full max-w-4xl grid-cols-2 gap-2 rounded-2xl border border-purple-500/35 bg-ink-850/85 p-2.5 shadow-[0_0_28px_rgb(168_85_247/0.18)] sm:grid-cols-4 lg:grid-cols-7">
        <input
          type="search"
          aria-label="Search by event name"
          placeholder="Event name..."
          value={filters.name}
          onChange={set("name")}
          className={`${SMALL_INPUT} col-span-2`}
        />
        <input
          type="search"
          aria-label="Search by venue"
          placeholder="City / Venue..."
          value={filters.venue}
          onChange={set("venue")}
          className={`${SMALL_INPUT} col-span-2 lg:col-span-1`}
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
          className={SMALL_INPUT}
        />
      </div>

      <div className="mt-6 mb-7 flex flex-wrap justify-center gap-2.5">
        {["All", ...EVENT_CATEGORIES].map((cat) => {
          const active = filters.category === cat;
          return (
            <button
              key={cat}
              type="button"
              aria-pressed={active}
              onClick={() => onChange({ ...filters, category: cat })}
              className={`rounded-full border px-4.5 py-2 text-[13px] font-bold transition hover:-translate-y-px ${
                active
                  ? "border-transparent bg-linear-to-br from-indigo-500 to-fuchsia-500 text-white shadow-[0_4px_16px_rgb(217_70_239/0.4)]"
                  : "border-white/10 bg-white/5 text-slate-200 hover:border-purple-400"
              }`}
            >
              {cat}
            </button>
          );
        })}
        {hasActiveFilters(filters) && (
          <button
            type="button"
            onClick={() => onChange(EMPTY_FILTERS)}
            className="rounded-full px-3 py-2 text-[13px] font-semibold text-purple-300 underline-offset-4 hover:underline"
          >
            Clear filters
          </button>
        )}
      </div>
    </>
  );
}

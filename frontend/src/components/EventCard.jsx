import { useState } from "react";
import { getEventBannerImage } from "../lib/eventArtwork";
import { getEventStatus } from "../lib/events";
import { formatEventDate, formatINR } from "../lib/format";
import Button from "./ui/Button";
import { INPUT_CLASS } from "./ui/Field";

const BANNER_GRADIENTS = {
  concert: "from-indigo-900 via-purple-600 to-pink-600",
  conference: "from-slate-800 via-sky-700 to-cyan-500",
  sports: "from-emerald-900 via-emerald-500 to-emerald-300",
  theatre: "from-rose-950 via-rose-700 to-amber-500",
  comedy: "from-amber-900 via-amber-600 to-amber-400",
  tech: "from-emerald-900 via-sky-600 to-indigo-500",
};

const SEAT_BADGE = {
  sold: "border-red-500/35 bg-red-500/15 text-red-400",
  low: "border-amber-500/35 bg-amber-500/15 text-amber-400",
  ok: "border-emerald-500/35 bg-emerald-500/15 text-emerald-400",
};

const PILL = "rounded-full border border-white/20 bg-slate-900/70 px-3 py-1 text-[11px] font-extrabold text-white";

function bookLabel({ isStarted, isSoldOut }, user, total) {
  if (isStarted) return "Event Started";
  if (isSoldOut) return "Sold Out";
  if (!user) return "Sign in to Book";
  return `Book · ${formatINR(total)}`;
}

/** Admin-only inline controls: add seats, edit, delete. */
function AdminControls({ event, onAddSeats, onEdit, onDelete }) {
  const [seats, setSeats] = useState("");
  return (
    <div className="mt-3 flex items-center gap-1.5 border-t border-white/10 pt-3">
      <input
        type="number"
        min="1"
        step="1"
        placeholder="+10"
        aria-label={`Seats to add to ${event.name}`}
        value={seats}
        onChange={(e) => setSeats(e.target.value)}
        className={`${INPUT_CLASS} w-16 px-2 py-1.5 text-xs`}
      />
      <Button
        variant="ghost"
        size="sm"
        onClick={async () => {
          if (await onAddSeats(event.id, seats === "" ? 10 : Number(seats))) setSeats("");
        }}
      >
        + Seats
      </Button>
      <Button variant="ghost" size="sm" onClick={() => onEdit(event)}>
        Edit
      </Button>
      <Button variant="danger" size="sm" className="ml-auto" onClick={() => onDelete(event)}>
        Delete
      </Button>
    </div>
  );
}

/**
 * One event in the discovery grid. Owns its quantity/promo inputs and
 * disables booking when the event is sold out or has already started.
 */
export default function EventCard({ event, user, now, onBook, onAddSeats, onEdit, onDelete }) {
  const status = getEventStatus(event, now);
  const [qty, setQty] = useState(1);
  const [promo, setPromo] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const maxQty = Math.max(1, event.seats_available);
  const clampQty = (value) => Math.min(maxQty, Math.max(1, Math.floor(Number(value) || 1)));
  const badgeTone = status.isSoldOut ? "sold" : status.isLow ? "low" : "ok";
  const banner = BANNER_GRADIENTS[event.category.toLowerCase()] ?? BANNER_GRADIENTS.concert;
  const bannerImg = getEventBannerImage(event.category);

  const handleBook = async () => {
    setSubmitting(true);
    try {
      const ok = await onBook(event, qty, promo.trim());
      if (ok) {
        setPromo("");
        setQty(1);
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <article
      data-testid={`event-card-${event.id}`}
      className="group animate-fade-up overflow-hidden rounded-[20px] border border-white/10 bg-ink-850/85 shadow-[0_12px_30px_rgb(0_0_0/0.4)] backdrop-blur-md transition-all duration-300 ease-out hover:z-10 hover:-translate-y-2.5 hover:scale-[1.035] hover:border-fuchsia-400/60 hover:shadow-[0_28px_56px_rgb(168_85_247/0.35)]"
    >
      <div className="relative h-36 overflow-hidden">
        <img
          src={bannerImg}
          alt={`${event.category} stage`}
          className="h-full w-full object-cover transition-transform duration-500 ease-out group-hover:scale-110"
        />
        <div
          className={`absolute inset-0 bg-linear-to-br opacity-55 mix-blend-multiply ${banner}`}
        />
        <div className="absolute inset-x-0 bottom-0 h-14 bg-linear-to-t from-ink-850/95 to-transparent" />
        <div className="absolute inset-x-4 top-3.5 flex items-center justify-between">
          <span className={PILL}>{event.category}</span>
          <span className={PILL}>{event.event_code}</span>
        </div>
      </div>

      <div className="px-5 pt-3.5 pb-5">
        <div className="mb-1.5 text-xs font-bold text-purple-300">{formatEventDate(event.date_time)}</div>
        <h3 className="font-display mb-1 text-lg font-extrabold tracking-tight text-white">{event.name}</h3>
        <p className="text-[13px] text-slate-400">{event.venue}</p>

        <div className="my-3.5 h-px bg-white/10" />

        <div className="mb-3.5 flex items-center justify-between">
          <div>
            <span className="block text-[11px] text-slate-400">Price per ticket</span>
            <span className="text-[22px] font-extrabold text-white">{formatINR(event.ticket_price)}</span>
          </div>
          <span className={`rounded-full border px-3 py-1 text-xs font-bold ${SEAT_BADGE[badgeTone]}`}>
            {status.isSoldOut ? "Sold Out" : `${event.seats_available} seats left`}
          </span>
        </div>

        {user && status.canBook && (
          <input
            type="text"
            placeholder="Promo code (e.g. WELCOME20)"
            aria-label={`Promo code for ${event.name}`}
            value={promo}
            onChange={(e) => setPromo(e.target.value.toUpperCase())}
            className={`${INPUT_CLASS} mb-2 py-2 text-xs`}
          />
        )}

        <div className="flex items-center gap-2.5">
          <div className="inline-flex items-center rounded-[10px] border border-white/15 bg-white/5">
            <button
              type="button"
              aria-label="Decrease tickets"
              disabled={!status.canBook || qty <= 1}
              onClick={() => setQty(qty - 1)}
              className="h-9 w-8 font-bold text-white disabled:opacity-40"
            >
              −
            </button>
            <input
              type="number"
              min="1"
              max={maxQty}
              aria-label={`Tickets for ${event.name}`}
              disabled={!status.canBook}
              value={qty}
              onChange={(e) => setQty(clampQty(e.target.value))}
              className="w-10 [appearance:textfield] bg-transparent text-center text-sm font-bold text-white outline-none disabled:opacity-40 [&::-webkit-inner-spin-button]:appearance-none"
            />
            <button
              type="button"
              aria-label="Increase tickets"
              disabled={!status.canBook || qty >= maxQty}
              onClick={() => setQty(qty + 1)}
              className="h-9 w-8 font-bold text-white disabled:opacity-40"
            >
              +
            </button>
          </div>

          <Button className="h-[38px] flex-1" disabled={!status.canBook || submitting} onClick={handleBook}>
            {submitting ? "Booking..." : bookLabel(status, user, event.ticket_price * qty)}
          </Button>
        </div>

        {user?.role === "admin" && (
          <AdminControls event={event} onAddSeats={onAddSeats} onEdit={onEdit} onDelete={onDelete} />
        )}
      </div>
    </article>
  );
}

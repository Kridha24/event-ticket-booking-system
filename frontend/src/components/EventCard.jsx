import { memo, useState } from "react";
import { getEventBannerImage } from "../lib/eventArtwork";
import { getEventStatus } from "../lib/events";
import { formatEventDate, formatINR } from "../lib/format";
import Button from "./ui/Button";
import { INPUT_CLASS } from "./ui/Field";
import Tilt3DCard from "./ui/Tilt3DCard";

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

const PILL = "rounded-full border border-white/20 bg-slate-900/70 px-3 py-1 text-[11px] font-extrabold text-white backdrop-blur-md";

/** Admin-only inline controls: add seats, edit, delete. */
function AdminControls({ event, onAddSeats, onEdit, onDelete }) {
  const [seats, setSeats] = useState("");
  return (
    <div
      className="mt-3 flex items-center gap-1.5 border-t border-white/10 pt-3"
      onClick={(e) => e.stopPropagation()}
    >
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
 * Clean discovery card: shows event artwork, title, date/venue, price, and
 * seat availability. Clicking opens the full EventDetailPage checkout view.
 */
function EventCard({
  event,
  user,
  now,
  motionEnabled = true,
  waitlistStatus = null,
  onSelect,
  onJoinWaitlist,
  onAddSeats,
  onEdit,
  onDelete,
}) {
  const status = getEventStatus(event, now);
  const isAdmin = user?.role === "admin";
  const badgeTone = status.isSoldOut ? "sold" : status.isLow ? "low" : "ok";
  const banner = BANNER_GRADIENTS[event.category.toLowerCase()] ?? BANNER_GRADIENTS.concert;
  const bannerImg = getEventBannerImage(event.category);

  const ctaLabel = status.isStarted
    ? "Event Started"
    : status.isSoldOut
      ? "Sold Out"
      : "Book Tickets →";

  return (
    <Tilt3DCard className="rounded-[20px] hover:z-10" maxTilt={7} disabled={!motionEnabled}>
      <article
        data-testid={`event-card-${event.id}`}
        onClick={() => {
          if (!isAdmin) onSelect?.(event);
        }}
        className={`group animate-fade-up overflow-hidden rounded-[20px] border border-white/10 bg-ink-850/85 shadow-[0_12px_30px_rgb(0_0_0/0.4)] backdrop-blur-md transition-all duration-300 ease-out hover:border-fuchsia-400/60 hover:shadow-[0_28px_56px_rgb(168_85_247/0.35)] ${
          isAdmin ? "" : "cursor-pointer"
        }`}
      >
      <div className="relative h-40 overflow-hidden">
        <img
          src={bannerImg}
          alt={`${event.category} stage`}
          loading="lazy"
          className="h-full w-full object-cover transition-transform duration-500 ease-out group-hover:scale-110"
        />
        <div
          className={`absolute inset-0 bg-linear-to-br opacity-50 mix-blend-multiply ${banner}`}
        />
        <div className="absolute inset-x-0 bottom-0 h-16 bg-linear-to-t from-ink-850 to-transparent" />
        <div className="absolute inset-x-4 top-3.5 flex items-center justify-between">
          <span className={PILL}>{event.category}</span>
          <span className={PILL}>{event.event_code}</span>
        </div>
      </div>

      <div className="px-5 pt-3.5 pb-5">
        <div className="mb-1.5 text-xs font-bold text-purple-300">{formatEventDate(event.date_time)}</div>
        <h3 className="font-display mb-1 text-lg font-extrabold tracking-tight text-white">
          {event.name}
        </h3>
        <p className="text-[13px] text-slate-400">{event.venue}</p>

        <div className="my-3.5 h-px bg-white/10" />

        <div className="mb-4 flex items-center justify-between">
          <div>
            <span className="block text-[11px] text-slate-400">Starting at</span>
            <span className="font-display text-2xl font-black tabular-nums text-white">
              {formatINR(event.ticket_price)}
            </span>
          </div>
          <span className={`rounded-full border px-3 py-1 text-xs font-bold tabular-nums ${SEAT_BADGE[badgeTone]}`}>
            {status.isSoldOut ? "Sold Out" : `${event.seats_available} seats left`}
          </span>
        </div>

        {!isAdmin && (
          <div className="flex flex-col gap-2">
            <Button
              className="w-full"
              disabled={!status.canBook}
              onClick={(e) => {
                e.stopPropagation();
                onSelect?.(event);
              }}
            >
              {ctaLabel}
            </Button>
            {status.isSoldOut && !status.isStarted && onJoinWaitlist && (
              <Button
                variant="ghost"
                size="sm"
                className="w-full"
                disabled={waitlistStatus === "WAITING"}
                onClick={(e) => {
                  e.stopPropagation();
                  onJoinWaitlist(event);
                }}
              >
                {waitlistStatus === "WAITING"
                  ? "On Waitlist ✓"
                  : waitlistStatus === "NOTIFIED"
                    ? "Seats Unlocked — Book Now!"
                    : "Join Waitlist"}
              </Button>
            )}
          </div>
        )}

        {isAdmin && (
          <AdminControls event={event} onAddSeats={onAddSeats} onEdit={onEdit} onDelete={onDelete} />
        )}
      </div>
    </article>
    </Tilt3DCard>
  );
}

export default memo(EventCard);

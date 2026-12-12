import { memo, useState } from "react";
import { isStaffRole } from "../lib/auth";
import { getCategoryMeta } from "../lib/categories";
import { getEventBannerImage } from "../lib/eventArtwork";
import { getEventStatus } from "../lib/events";
import { formatEventDate, formatINR } from "../lib/format";
import Button from "./ui/Button";
import { INPUT_CLASS } from "./ui/Field";
import Tilt3DCard from "./ui/Tilt3DCard";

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

/** Deterministic rating & vote count for BookMyShow-style social proof row. */
function getEventSocialProof(eventId = 1) {
  const rating = (9.1 + ((eventId * 3) % 9) * 0.1).toFixed(1);
  const votes = 4 + ((eventId * 7) % 34);
  return { rating, votes: `${votes}K` };
}

/**
 * BookMyShow-inspired vertical 3:4 poster card with subtle 3D tilt,
 * top-left status pill, top-right Promoted/price chip, and clean metadata below.
 */
function EventCard({
  event,
  user,
  now,
  motionEnabled = true,
  waitlistStatus = null,
  isSaved = false,
  onToggleSave,
  onSelect,
  onJoinWaitlist,
  onAddSeats,
  onEdit,
  onDelete,
}) {
  const status = getEventStatus(event, now);
  const isAdmin = isStaffRole(user);
  const bannerImg = getEventBannerImage(event.category);
  const catMeta = getCategoryMeta(event.category);
  const social = getEventSocialProof(event.id);
  const isPromoted = event.id % 2 === 1;

  const topBadge = status.isStarted
    ? { label: "STARTED", cls: "bg-slate-900/90 text-slate-300 border-white/15" }
    : status.isSoldOut
      ? { label: "SOLD OUT", cls: "bg-rose-600/95 text-white border-rose-400/40" }
      : status.isLow
        ? { label: "FILLING FAST", cls: "bg-amber-500 text-[#080d1a] border-amber-300/50" }
        : { label: "((•)) LIVE", cls: "bg-rose-500 text-white border-rose-300/40" };

  const ctaLabel = status.isStarted
    ? "Event Started"
    : status.isSoldOut
      ? "Sold Out"
      : "Book Tickets →";

  return (
    <Tilt3DCard className="rounded-2xl hover:z-10" maxTilt={6} disabled={!motionEnabled}>
      <article
        data-testid={`event-card-${event.id}`}
        onClick={() => {
          if (!isAdmin) onSelect?.(event);
        }}
        className={`group animate-fade-up flex h-full flex-col overflow-hidden rounded-2xl border border-white/10 bg-ink-850/90 p-2.5 shadow-[0_12px_28px_rgb(0_0_0/0.35)] backdrop-blur-md transition-all duration-300 hover:border-lime-400/60 hover:shadow-[0_22px_48px_rgb(132_204_22/0.16)] ${
          isAdmin ? "" : "cursor-pointer"
        }`}
      >
        {/* Tall 3:4 Poster Container */}
        <div className="dark-surface relative aspect-[3/4] w-full overflow-hidden rounded-xl bg-ink-900">
          <img
            src={bannerImg}
            alt={`${event.name} poster`}
            loading="lazy"
            className="h-full w-full object-cover transition-transform duration-500 ease-out group-hover:scale-105"
          />
          <div className="absolute inset-x-0 top-0 h-20 bg-linear-to-b from-[#080d1a]/75 to-transparent" />
          <div className="absolute inset-x-0 bottom-0 h-24 bg-linear-to-t from-[#080d1a]/95 via-[#080d1a]/50 to-transparent" />

          {/* Top-left Status & Top-right Promoted + Save */}
          <div className="absolute inset-x-2.5 top-2.5 flex items-center justify-between gap-1.5">
            <span
              className={`rounded-md border px-2 py-0.5 text-[10px] font-black tracking-wider uppercase shadow-xs ${topBadge.cls}`}
            >
              {topBadge.label}
            </span>
            <div className="flex items-center gap-1.5">
              {isPromoted && (
                <span className="rounded-md bg-lime-400 px-2 py-0.5 text-[10px] font-black tracking-wide text-[#080d1a] uppercase shadow-xs">
                  Promoted
                </span>
              )}
              {onToggleSave && (
                <button
                  type="button"
                  aria-label={isSaved ? `Remove ${event.name} from saved` : `Save ${event.name}`}
                  onClick={(e) => {
                    e.stopPropagation();
                    onToggleSave(event.id);
                  }}
                  className={`grid size-7 place-items-center rounded-full border text-xs transition backdrop-blur-md ${
                    isSaved
                      ? "border-rose-400 bg-rose-500 text-white"
                      : "border-white/25 bg-[#080d1a]/75 text-white hover:border-lime-400"
                  }`}
                  title={isSaved ? "Saved" : "Save event"}
                >
                  {isSaved ? "♥" : "♡"}
                </button>
              )}
            </div>
          </div>

          {/* Bottom-left Price & Bottom-right Seats Overlay */}
          <div className="absolute inset-x-2.5 bottom-2.5 flex items-end justify-between gap-2">
            <span className="rounded-lg border border-white/15 bg-[#080d1a]/85 px-2.5 py-1 text-xs font-black tabular-nums text-lime-400 backdrop-blur-md">
              From {formatINR(event.ticket_price)}
            </span>
            <span className="rounded-lg border border-white/15 bg-[#080d1a]/85 px-2 py-1 text-[10px] font-bold tabular-nums text-slate-200 backdrop-blur-md">
              {status.isSoldOut ? "0 left" : `${event.seats_available} left`}
            </span>
          </div>
        </div>

        {/* Clean Metadata Stack Below Poster */}
        <div className="flex flex-1 flex-col px-1.5 pt-3 pb-1 text-left">
          <h3 className="font-display line-clamp-2 text-base leading-snug font-extrabold tracking-tight text-white">
            {event.name}
          </h3>

          <div className="mt-1.5 flex items-center gap-2 text-xs font-semibold text-slate-300">
            <span className="inline-flex items-center gap-1 text-lime-400">
              ★ {social.rating}/10
            </span>
            <span className="text-slate-500">·</span>
            <span className="text-slate-400">{social.votes} Votes</span>
          </div>

          <p className="mt-1 line-clamp-1 text-xs text-slate-400">
            {catMeta.badge} · {event.venue}
          </p>
          <p className="mt-0.5 text-[11px] font-medium text-slate-500">
            {formatEventDate(event.date_time)}
          </p>

          <div className="mt-auto pt-3">
            {!isAdmin && (
              <div className="flex flex-col gap-2">
                <Button
                  size="sm"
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
                    className="w-full text-xs"
                    disabled={Boolean(waitlistStatus)}
                    onClick={(e) => {
                      e.stopPropagation();
                      onJoinWaitlist(event);
                    }}
                  >
                    {waitlistStatus === "notified"
                      ? "Seats Unlocked — Book Now!"
                      : waitlistStatus === "waiting"
                        ? "On Waitlist ✓"
                        : "Join Waitlist"}
                  </Button>
                )}
              </div>
            )}

            {isAdmin && (
              <AdminControls
                event={event}
                onAddSeats={onAddSeats}
                onEdit={onEdit}
                onDelete={onDelete}
              />
            )}
          </div>
        </div>
      </article>
    </Tilt3DCard>
  );
}

export default memo(EventCard);

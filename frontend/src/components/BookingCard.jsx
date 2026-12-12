import { memo } from "react";
import { getEventBannerImage } from "../lib/eventArtwork";
import { canCancelBooking } from "../lib/events";
import { formatEventDate, formatINR } from "../lib/format";
import Button from "./ui/Button";

const STATUS_TONE = {
  confirmed: "bg-emerald-500/20 text-emerald-400",
  cancelled: "bg-red-500/20 text-red-400",
};

function Spec({ label, children }) {
  return (
    <div>
      <span className="block text-[11px] text-slate-400">{label}</span>
      <strong className="text-[13px] tabular-nums">{children}</strong>
    </div>
  );
}

/**
 * A booking stub in "My Bookings". Supports `horizontal`, `vertical`, `grid`,
 * and `wallet` layouts while preserving cancellation eligibility rules.
 */
function BookingCard({
  booking,
  now,
  layout = "horizontal",
  onCancel,
  onViewPass,
}) {
  const { event } = booking;
  const cancellable = canCancelBooking(booking, now);
  const isConfirmed = booking.status === "confirmed";
  const bannerImg = event?.category ? getEventBannerImage(event.category) : null;

  const actions = isConfirmed && (
    <div className={`flex shrink-0 gap-2 ${layout === "vertical" || layout === "grid" ? "mt-4 flex-col" : "flex-col"}`}>
      <Button onClick={() => onViewPass(booking)}>View E-Ticket</Button>
      {cancellable ? (
        <Button variant="danger" onClick={() => onCancel(booking)}>
          Cancel Booking
        </Button>
      ) : (
        <span className="text-center text-[11px] text-slate-500">Event started · cannot cancel</span>
      )}
    </div>
  );

  if (layout === "vertical" || layout === "grid") {
    return (
      <div
        data-testid={`booking-${booking.id}`}
        className="group flex flex-col justify-between overflow-hidden rounded-2xl border border-white/15 bg-ink-850/85 shadow-[0_14px_34px_rgb(0_0_0/0.45)] backdrop-blur-md transition-all duration-300 hover:-translate-y-1.5 hover:border-fuchsia-400/50"
      >
        {bannerImg && (
          <div className="relative h-28 overflow-hidden">
            <img
              src={bannerImg}
              alt={event?.name ?? "Event"}
              className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
            />
            <div className="absolute inset-0 bg-linear-to-t from-ink-850 via-ink-850/30 to-transparent" />
            <span
              className={`absolute top-3 right-3 rounded-full px-2.5 py-0.5 text-[11px] font-bold uppercase backdrop-blur-md ${STATUS_TONE[booking.status] ?? ""}`}
            >
              {booking.status}
            </span>
          </div>
        )}
        <div className="flex flex-1 flex-col justify-between p-5">
          <div>
            <div className="mb-1.5 flex items-center justify-between gap-2">
              <span className="text-[11px] font-bold text-slate-400">BOOKING #{booking.id}</span>
              {booking.checked_in_at && (
                <span className="rounded-full bg-cyan-500/20 px-2.5 py-0.5 text-[11px] font-bold text-cyan-300">
                  Checked In ✓
                </span>
              )}
              {!bannerImg && (
                <span className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold uppercase ${STATUS_TONE[booking.status] ?? ""}`}>
                  {booking.status}
                </span>
              )}
            </div>
            <h3 className="font-display text-lg font-extrabold text-white">
              {event?.name ?? `Event #${booking.event_id}`}
            </h3>
            {event && (
              <p className="mt-0.5 text-xs text-slate-400">
                {event.venue} · {formatEventDate(event.date_time)}
              </p>
            )}
            <div className="mt-4 grid grid-cols-2 gap-3 border-t border-dashed border-white/15 pt-3">
              <Spec label="Quantity">{booking.tickets} Ticket(s)</Spec>
              <Spec label="Total Paid">
                {formatINR(booking.total_price)}
                {booking.promo_code ? ` (${booking.promo_code})` : ""}
              </Spec>
              <Spec label="Booked On">{new Date(booking.booked_at).toLocaleDateString("en-IN")}</Spec>
              {booking.seat_labels?.length > 0 && (
                <Spec label="Seats">{booking.seat_labels.join(", ")}</Spec>
              )}
            </div>
            {booking.status === "cancelled" && booking.cancelled_at && (
              <p className="mt-2 text-[11px] font-semibold text-red-400">
                Cancelled on {new Date(booking.cancelled_at).toLocaleString("en-IN")}
              </p>
            )}
          </div>
          {actions}
        </div>
      </div>
    );
  }

  const walletClasses =
    layout === "wallet"
      ? "shadow-[0_-10px_28px_rgb(0_0_0/0.55)] transition-all duration-300 hover:-translate-y-2 hover:border-cyan-400/50"
      : "transition-all duration-200 hover:border-white/25";

  return (
    <div
      data-testid={`booking-${booking.id}`}
      className={`flex flex-col justify-between gap-4 rounded-2xl border border-white/15 bg-ink-850/90 p-5 backdrop-blur-md sm:flex-row sm:items-center sm:p-6 ${walletClasses}`}
    >
      <div className="flex items-start gap-4">
        {bannerImg && (
          <img
            src={bannerImg}
            alt={event?.name ?? "Event"}
            className="hidden h-20 w-24 shrink-0 rounded-xl border border-white/10 object-cover sm:block"
          />
        )}
        <div>
          <div className="mb-1.5 flex items-center gap-2.5">
            <span className="text-[11px] font-bold text-slate-400">BOOKING #{booking.id}</span>
            <span
              className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold uppercase ${STATUS_TONE[booking.status] ?? ""}`}
            >
              {booking.status}
            </span>
            {booking.checked_in_at && (
              <span className="rounded-full bg-cyan-500/20 px-2.5 py-0.5 text-[11px] font-bold text-cyan-300">
                Checked In ✓
              </span>
            )}
          </div>
          <h3 className="font-display text-lg font-extrabold text-white">
            {event?.name ?? `Event #${booking.event_id}`}
          </h3>
          {event && (
            <p className="text-[13px] text-slate-400">
              {event.venue} · {formatEventDate(event.date_time)}
            </p>
          )}
          <div className="mt-3 flex flex-wrap gap-6">
            <Spec label="Quantity">{booking.tickets} Ticket(s)</Spec>
            <Spec label="Total Paid">
              {formatINR(booking.total_price)}
              {booking.promo_code ? ` (${booking.promo_code})` : ""}
            </Spec>
            <Spec label="Booked On">{new Date(booking.booked_at).toLocaleDateString("en-IN")}</Spec>
            {booking.seat_labels?.length > 0 && (
              <Spec label="Seats">{booking.seat_labels.join(", ")}</Spec>
            )}
          </div>
          {booking.status === "cancelled" && booking.cancelled_at && (
            <p className="mt-2 text-[11px] font-semibold text-red-400">
              Cancelled on {new Date(booking.cancelled_at).toLocaleString("en-IN")}
            </p>
          )}
        </div>
      </div>

      {actions}
    </div>
  );
}

export default memo(BookingCard);

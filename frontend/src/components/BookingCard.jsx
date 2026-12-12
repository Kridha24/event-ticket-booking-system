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
      <strong className="text-[13px]">{children}</strong>
    </div>
  );
}

/**
 * A booking stub in "My Bookings". "Cancel" only appears while the booking is
 * confirmed and its event has not started (mirrors the server rule).
 */
export default function BookingCard({ booking, now, onCancel, onViewPass }) {
  const { event } = booking;
  const cancellable = canCancelBooking(booking, now);
  const isConfirmed = booking.status === "confirmed";

  return (
    <div
      data-testid={`booking-${booking.id}`}
      className="flex flex-col justify-between gap-4 rounded-2xl border border-white/10 bg-ink-850/80 p-5 sm:flex-row sm:items-center sm:p-6"
    >
      <div>
        <div className="mb-1.5 flex items-center gap-2.5">
          <span className="text-[11px] font-bold text-slate-400">BOOKING #{booking.id}</span>
          <span
            className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold uppercase ${STATUS_TONE[booking.status] ?? ""}`}
          >
            {booking.status}
          </span>
        </div>
        <h3 className="text-lg font-bold text-white">{event?.name ?? `Event #${booking.event_id}`}</h3>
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
        </div>
      </div>

      {isConfirmed && (
        <div className="flex shrink-0 flex-col gap-2">
          <Button onClick={() => onViewPass(booking)}>View E-Ticket</Button>
          {cancellable ? (
            <Button variant="danger" onClick={() => onCancel(booking)}>
              Cancel Booking
            </Button>
          ) : (
            <span className="text-center text-[11px] text-slate-500">Event started · cannot cancel</span>
          )}
        </div>
      )}
    </div>
  );
}

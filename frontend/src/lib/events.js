/**
 * Pure helpers for event/booking state. Kept free of React so the rules that
 * drive the UI (e.g. when "Book" or "Cancel" is allowed) are unit-testable.
 */

/** Seats at or below this count are flagged as "low". */
export const LOW_SEAT_THRESHOLD = 15;

/** Categories offered in filters and admin forms. */
export const EVENT_CATEGORIES = [
  "Cinema",
  "Dining",
  "Cafes",
  "Concert",
  "Sports",
  "Comedy",
  "Theatre",
  "Conference",
  "Tech",
];

/**
 * Derive booking availability for an event.
 * @param {{seats_available: number, date_time: string}} event
 * @param {Date} [now]
 */
export function getEventStatus(event, now = new Date()) {
  const isSoldOut = event.seats_available <= 0;
  const isStarted = new Date(event.date_time) <= now;
  const isLow = !isSoldOut && event.seats_available <= LOW_SEAT_THRESHOLD;
  return { isSoldOut, isStarted, isLow, canBook: !isSoldOut && !isStarted };
}

/**
 * A booking can be cancelled only while confirmed and before its event starts.
 * Without event details we cannot prove the event is upcoming, so we refuse.
 * @param {{status: string, event?: {date_time: string} | null}} booking
 * @param {Date} [now]
 */
export function canCancelBooking(booking, now = new Date()) {
  if (booking.status !== "confirmed" || !booking.event) return false;
  return new Date(booking.event.date_time) > now;
}

/** ISO string -> value accepted by <input type="datetime-local"> (local time). */
export function toDatetimeLocal(isoString) {
  if (!isoString) return "";
  const d = new Date(isoString);
  const pad = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(
    d.getHours()
  )}:${pad(d.getMinutes())}`;
}

/** Convert an event form (string inputs) into the API payload shape. */
export function toEventPayload(form) {
  const base = {
    event_code: form.event_code.trim(),
    name: form.name.trim(),
    venue: form.venue.trim(),
    category: form.category,
    date_time: new Date(form.date_time).toISOString(),
    ticket_price: Number(form.ticket_price || 0),
    seats_available: Number(form.seats_available || 0),
  };
  if (form.useTiers && Array.isArray(form.tiers) && form.tiers.length > 0) {
    base.tiers = form.tiers
      .filter((t) => Number(t.seats_total) > 0)
      .map((t) => ({
        name: t.name.trim(),
        price: Number(t.price),
        seats_total: Number(t.seats_total),
      }));
  }
  return base;
}

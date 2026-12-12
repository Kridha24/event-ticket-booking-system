/** Display formatting helpers (Indian locale, rupees). */

export function formatINR(amount) {
  return `₹${Number(amount).toLocaleString("en-IN")}`;
}

export function formatEventDate(isoString) {
  const d = new Date(isoString);
  const date = d.toLocaleDateString("en-IN", {
    weekday: "short",
    day: "numeric",
    month: "short",
    year: "numeric",
  });
  const time = d.toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" });
  return `${date} · ${time}`;
}

/** Stable gate token printed on e-tickets and encoded into the QR seed. */
export function gateToken(booking) {
  return booking.pass_signature || `EVT${booking.event_id}-U${booking.user_id}-B${booking.id}`;
}

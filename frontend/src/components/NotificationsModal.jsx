import { formatEventDate } from "../lib/format";
import Button from "./ui/Button";
import Modal from "./ui/Modal";

/**
 * Live Notifications Center showing waitlist seat-unlock alerts,
 * upcoming confirmed booking reminders, and active promo codes.
 */
export default function NotificationsModal({
  open,
  user,
  bookings = [],
  waitlist = [],
  activePromos = [],
  onClose,
  onBookEvent,
  onViewPass,
  onCopyPromo,
}) {
  if (!open) return null;

  const notifiedWaitlist = waitlist.filter((w) => w.status === "NOTIFIED");
  const upcomingBookings = bookings.filter((b) => b.status === "confirmed").slice(0, 3);
  const promos =
    activePromos.length > 0
      ? activePromos
      : [{ code: "WELCOME20", discount_pct: 20, min_tickets: 1 }];

  return (
    <Modal title="Notifications & Live Alerts" onClose={onClose}>
      <div className="flex flex-col gap-3">
        {notifiedWaitlist.map((w) => (
          <div
            key={`wl-${w.id}`}
            className="flex items-center justify-between gap-3 rounded-2xl border border-emerald-400/35 bg-emerald-500/10 p-3.5"
          >
            <div>
              <span className="text-[10px] font-black tracking-wider text-emerald-400 uppercase">
                🎉 Seats Unlocked
              </span>
              <p className="text-sm font-bold text-white">
                {w.event?.name ?? `Event #${w.event_id}`}
              </p>
              <p className="text-xs text-slate-300">
                Your waitlisted seats ({w.quantity}) are available now.
              </p>
            </div>
            {w.event && (
              <Button
                size="sm"
                onClick={() => {
                  onClose();
                  onBookEvent(w.event);
                }}
              >
                Book Now
              </Button>
            )}
          </div>
        ))}

        {user &&
          upcomingBookings.map((b) => (
            <div
              key={`bk-${b.id}`}
              className="flex items-center justify-between gap-3 rounded-2xl border border-white/10 bg-white/5 p-3.5"
            >
              <div>
                <span className="text-[10px] font-black tracking-wider text-lime-400 uppercase">
                  🎟️ Confirmed Pass #{b.id}
                </span>
                <p className="text-sm font-bold text-white">
                  {b.event?.name ?? `Event #${b.event_id}`}
                </p>
                {b.event?.date_time && (
                  <p className="text-xs text-slate-400">{formatEventDate(b.event.date_time)}</p>
                )}
              </div>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => {
                  onClose();
                  onViewPass(b);
                }}
              >
                View QR
              </Button>
            </div>
          ))}

        {promos.slice(0, 2).map((p) => (
          <div
            key={`pr-${p.code}`}
            className="flex items-center justify-between gap-3 rounded-2xl border border-lime-400/25 bg-lime-400/10 p-3.5"
          >
            <div>
              <span className="text-[10px] font-black tracking-wider text-lime-400 uppercase">
                🎁 Active Offer
              </span>
              <p className="text-sm font-bold text-white">
                Use <span className="font-mono">{p.code}</span> for {p.discount_pct}% OFF
              </p>
              <p className="text-xs text-slate-400">
                Valid on {p.min_tickets || 1}+ ticket(s) at checkout.
              </p>
            </div>
            <Button
              size="sm"
              onClick={() => {
                onCopyPromo(p.code);
                onClose();
              }}
            >
              Copy
            </Button>
          </div>
        ))}
      </div>
    </Modal>
  );
}

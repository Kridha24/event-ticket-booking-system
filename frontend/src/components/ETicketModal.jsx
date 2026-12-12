import { formatINR, gateToken } from "../lib/format";
import TicketQrSvg from "./TicketQrSvg";
import Modal from "./ui/Modal";

function Detail({ label, children }) {
  return (
    <div>
      <span className="block text-slate-500">{label}</span>
      <strong className="break-all">{children}</strong>
    </div>
  );
}

/** Printable-style digital pass for a confirmed booking. */
export default function ETicketModal({ booking, holder, onClose }) {
  const token = gateToken(booking);
  const { event } = booking;

  return (
    <Modal title="StagePass E-Ticket" onClose={onClose}>
      <div className="mt-2 rounded-2xl border border-dashed border-slate-300 bg-slate-50 p-4 text-slate-900">
        <div className="flex justify-between text-xs text-slate-500">
          <span>PASS ID: #SP-{String(booking.id).padStart(5, "0")}</span>
          <span className="font-bold text-green-600">VERIFIED</span>
        </div>
        <div className="mt-3 flex items-center gap-3.5">
          <TicketQrSvg seed={token} />
          <div>
            <h3 className="mb-1 font-bold">{event?.name ?? `Event #${booking.event_id}`}</h3>
            <p className="text-[13px] text-slate-600">{event?.venue ?? "Confirmed Venue"}</p>
            {booking.promo_code && (
              <span className="mt-1.5 inline-block rounded-full bg-green-100 px-2 py-0.5 text-[11px] font-semibold text-green-700">
                Promo: {booking.promo_code}
              </span>
            )}
          </div>
        </div>
        <div className="mt-3.5 grid grid-cols-2 gap-2.5 text-[13px]">
          <Detail label="Admit">{booking.tickets} Guest(s)</Detail>
          <Detail label="Amount Paid">{formatINR(booking.total_price)}</Detail>
          <Detail label="Holder">{holder}</Detail>
          <Detail label="Gate Token">
            <code className="font-mono text-xs">{token}</code>
          </Detail>
        </div>
      </div>
    </Modal>
  );
}

import { useEffect, useState } from "react";
import { api } from "../api";
import { getCategoryMeta } from "../lib/categories";
import { formatEventDate, formatINR, gateToken } from "../lib/format";
import TicketQrSvg from "./TicketQrSvg";
import Button from "./ui/Button";
import Modal from "./ui/Modal";
import Tilt3DCard from "./ui/Tilt3DCard";

function Detail({ label, children }) {
  return (
    <div>
      <span className="block text-[11px] text-slate-500">{label}</span>
      <strong className="break-all tabular-nums text-slate-900">{children}</strong>
    </div>
  );
}

/**
 * Interactive 3D-tilting & flippable Digital Pass Modal.
 * Front shows the scannable QR & event summary; back shows gate verification metadata.
 */
export default function ETicketModal({ booking, holder, onClose }) {
  const [flipped, setFlipped] = useState(false);
  const [signedToken, setSignedToken] = useState("");
  const token = signedToken || gateToken(booking);
  const { event } = booking;
  const catMeta = getCategoryMeta(event?.category);

  useEffect(() => {
    let cancelled = false;
    api
      .getBookingPass?.(booking.id)
      ?.then((data) => {
        if (!cancelled && data?.ticket_token) setSignedToken(data.ticket_token);
      })
      ?.catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [booking.id]);

  return (
    <Modal title="StagePass E-Ticket" onClose={onClose}>
      <div className="mt-2 [perspective:1200px]">
        <Tilt3DCard maxTilt={6} className="rounded-2xl">
          <div
            data-testid="eticket-3d-flipper"
            style={{
              transformStyle: "preserve-3d",
              transform: flipped ? "rotateY(180deg)" : "rotateY(0deg)",
            }}
            className="relative min-h-[290px] transition-transform duration-500 ease-out"
          >
            {/* FRONT FACE: Scannable QR Pass */}
            <div
              data-testid="boarding-pass-printable"
              style={{ backfaceVisibility: "hidden" }}
              className="boarding-pass-print rounded-2xl border border-dashed border-slate-300 bg-slate-50 p-4 text-slate-900 shadow-lg"
            >
              <div className="flex justify-between text-xs text-slate-500">
                <span>PASS ID: #SP-{String(booking.id).padStart(5, "0")}</span>
                <span className="font-bold text-green-600">
                  {booking.checked_in_at ? "CHECKED IN ✓" : "VERIFIED"}
                </span>
              </div>
              <div className="mt-3 flex items-center gap-3.5">
                <TicketQrSvg seed={token} />
                <div>
                  <h3 className="font-display mb-1 text-base font-extrabold text-slate-900">
                    {event?.name ?? `Event #${booking.event_id}`}
                  </h3>
                  <p className="text-[13px] text-slate-600">{event?.venue ?? "Confirmed Venue"}</p>
                  {event?.date_time && (
                    <p className="mt-0.5 text-[11px] font-semibold text-indigo-600">
                      {formatEventDate(event.date_time)}
                    </p>
                  )}
                  <div className="mt-1.5 flex flex-wrap gap-1.5">
                    {event?.category && (
                      <span className="inline-block rounded-full bg-indigo-100 px-2 py-0.5 text-[11px] font-bold text-indigo-800">
                        {catMeta.badge}
                      </span>
                    )}
                    {booking.tier_name && (
                      <span className="inline-block rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-bold text-amber-800">
                        {booking.tier_name} Tier
                      </span>
                    )}
                    {booking.promo_code && (
                      <span className="inline-block rounded-full bg-green-100 px-2 py-0.5 text-[11px] font-semibold text-green-700">
                        Promo: {booking.promo_code}
                      </span>
                    )}
                  </div>
                </div>
              </div>
              <div className="mt-4 grid grid-cols-2 gap-2.5 border-t border-dashed border-slate-200 pt-3 text-[13px]">
                <Detail label="Admit">
                  {booking.tickets} Guest(s)
                  {booking.seat_labels?.length > 0 && (
                    <span className="mt-0.5 block font-mono text-[11px] text-indigo-700">
                      SEATS: {booking.seat_labels.join(", ")}
                    </span>
                  )}
                </Detail>
                <Detail label="Amount Paid">{formatINR(booking.total_price)}</Detail>
                <Detail label="Holder">{holder}</Detail>
                <Detail label="Gate Token">
                  <code className="font-mono text-xs">{token}</code>
                </Detail>
              </div>
            </div>

            {/* BACK FACE: Verification & Booking Metadata */}
            <div
              style={{
                backfaceVisibility: "hidden",
                transform: "rotateY(180deg)",
              }}
              className="dark-surface absolute inset-0 flex flex-col justify-between rounded-2xl border border-indigo-300/40 bg-linear-to-br from-slate-900 via-indigo-950 to-slate-900 p-4 text-slate-100 shadow-xl"
            >
              <div>
                <div className="flex items-center justify-between border-b border-white/15 pb-2.5 text-xs">
                  <span className="font-bold tracking-wider text-cyan-300 uppercase">
                    Verification Details
                  </span>
                  <span className="rounded-full bg-emerald-500/20 px-2 py-0.5 text-[10px] font-extrabold text-emerald-300 uppercase">
                    {booking.status}
                  </span>
                </div>
                <div className="mt-3 grid grid-cols-2 gap-3 text-xs">
                  <div>
                    <span className="block text-[10px] text-slate-400">Booking ID</span>
                    <strong className="font-mono text-white">#{booking.id}</strong>
                  </div>
                  <div>
                    <span className="block text-[10px] text-slate-400">Event Code</span>
                    <strong className="font-mono text-purple-300">
                      {event?.event_code ?? `EVT-${booking.event_id}`}
                    </strong>
                  </div>
                  <div>
                    <span className="block text-[10px] text-slate-400">Booked On</span>
                    <strong>{new Date(booking.booked_at).toLocaleString("en-IN")}</strong>
                  </div>
                  <div>
                    <span className="block text-[10px] text-slate-400">Gate Token</span>
                    <code className="font-mono text-[11px] text-cyan-300">{token}</code>
                  </div>
                  {booking.seat_labels?.length > 0 && (
                    <div className="col-span-2">
                      <span className="block text-[10px] text-slate-400">Reserved Seats / Tables</span>
                      <strong className="font-mono text-lime-300">
                        {booking.seat_labels.join(", ")}
                      </strong>
                    </div>
                  )}
                </div>
              </div>
              <p className="rounded-xl border border-white/10 bg-white/5 p-2.5 text-[11px] leading-relaxed text-slate-300">
                Present the front QR pass at the venue gate. Reservation secured with PostgreSQL
                row-level inventory locking.
              </p>
            </div>
          </div>
        </Tilt3DCard>
      </div>

      <div className="no-print mt-4 flex justify-between gap-2">
        <Button
          variant="ghost"
          size="sm"
          className="flex-1"
          onClick={() => setFlipped((f) => !f)}
        >
          {flipped ? "↻ Flip to Front QR Pass" : "↻ Flip to Verification Details"}
        </Button>
        <Button
          variant="primary"
          size="sm"
          className="flex-1"
          onClick={() => window.print?.()}
        >
          🖨 Print / Save Pass
        </Button>
      </div>
    </Modal>
  );
}

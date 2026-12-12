import { useEffect, useState } from "react";
import { api } from "../api";
import { getCategoryMeta } from "../lib/categories";
import { getEventBannerImage } from "../lib/eventArtwork";
import { getEventStatus } from "../lib/events";
import { formatEventDate, formatINR } from "../lib/format";
import SeatMap3D from "./SeatMap3D";
import Button from "./ui/Button";
import { INPUT_CLASS } from "./ui/Field";
import { Panel } from "./ui/Layout";

const DEFAULT_OFFERS = [
  {
    code: "WELCOME20",
    discount_pct: 20,
    min_tickets: 1,
    badge: "POPULAR",
  },
];

/**
 * Full-page Event Details & Checkout view opened when a user clicks an event card.
 * Displays complete event info, attendee profile details, available offers/discounts,
 * live price breakdown, quantity selector, and booking confirmation.
 */
export default function EventDetailPage({
  event,
  user,
  now,
  colorMode = "dark",
  onBack,
  onBook,
}) {
  const status = getEventStatus(event, now);
  const tiers = event.tiers ?? [];
  const [selectedTierName, setSelectedTierName] = useState(
    () => (tiers.find((t) => t.seats_available > 0) ?? tiers[0])?.name ?? null
  );
  const activeTier = tiers.find((t) => t.name === selectedTierName) ?? null;

  const [qty, setQty] = useState(1);
  const [selectedSeats, setSelectedSeats] = useState([]);
  const [seatLayout, setSeatLayout] = useState(null);
  const [promo, setPromo] = useState("");
  const [offers, setOffers] = useState(DEFAULT_OFFERS);
  const [submitting, setSubmitting] = useState(false);
  const [holdSecondsLeft, setHoldSecondsLeft] = useState(null);

  const refreshSeatLayout = () => {
    api
      .getEventSeats?.(event.id)
      ?.then((data) => {
        if (data?.zones) setSeatLayout(data);
      })
      ?.catch(() => {});
  };

  useEffect(() => {
    let cancelled = false;
    api
      .getEventSeats?.(event.id)
      ?.then((data) => {
        if (!cancelled && data?.zones) setSeatLayout(data);
      })
      ?.catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [event.id]);

  useEffect(() => {
    if (!user) return undefined;
    let cancelled = false;
    api
      .getActivePromos()
      .then((list) => {
        if (!cancelled && Array.isArray(list) && list.length > 0) {
          setOffers(list);
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [user]);

  const unitPrice = activeTier ? activeTier.price : event.ticket_price;
  const availableForSelection = activeTier ? activeTier.seats_available : event.seats_available;
  const canBookSelection = !status.isStarted && availableForSelection > 0;

  useEffect(() => {
    if (!canBookSelection || !user) return undefined;
    let cancelled = false;
    const lockFn = api.lockSeats ?? api.createHold;
    lockFn(event.id, {
      tickets: qty,
      ...(activeTier ? { tier_name: activeTier.name } : {}),
      ...(selectedSeats.length > 0 ? { seat_labels: selectedSeats } : {}),
    })
      .then((res) => {
        if (cancelled || !res?.expires_at) return;
        const secs = Math.max(0, Math.floor((new Date(res.expires_at) - Date.now()) / 1000));
        setHoldSecondsLeft(secs);
      })
      .catch(() => {
        // Refresh seat map in case another user just locked one of these seats
        refreshSeatLayout();
      });

    return () => {
      cancelled = true;
    };
  }, [event.id, qty, activeTier?.name, selectedSeats, canBookSelection, user]);

  useEffect(() => {
    if (holdSecondsLeft === null || holdSecondsLeft <= 0) return undefined;
    const timer = setInterval(() => {
      setHoldSecondsLeft((s) => (s !== null && s > 0 ? s - 1 : 0));
    }, 1000);
    return () => clearInterval(timer);
  }, [holdSecondsLeft]);

  useEffect(() => {
    return () => {
      if (user) {
        const unlockFn = api.unlockSeats ?? api.releaseHold;
        unlockFn(event.id).catch(() => {});
      }
    };
  }, [event.id, user]);
  const maxQty = Math.max(1, availableForSelection);
  const clampQty = (v) => Math.min(maxQty, Math.max(1, Math.floor(Number(v) || 1)));
  const bannerImg = getEventBannerImage(event.category);
  const catMeta = getCategoryMeta(event.category);
  const displayName = user?.name || user?.sub?.split("@")[0] || "Attendee";

  const matchedOffer = offers.find(
    (o) => o.code === promo.trim().toUpperCase() && qty >= (o.min_tickets ?? 1)
  );
  const seatZoneMap = {};
  for (const z of seatLayout?.zones ?? []) {
    for (const r of z.rows ?? []) {
      for (let c = 1; c <= (z.seats_per_row ?? 0); c += 1) {
        seatZoneMap[`${z.seat_prefix}-${r}${c}`] = z;
      }
    }
  }
  const subtotal =
    selectedSeats.length > 0 && Object.keys(seatZoneMap).length > 0
      ? selectedSeats.reduce((sum, lbl) => sum + (seatZoneMap[lbl]?.price ?? unitPrice), 0)
      : unitPrice * qty;
  const estDiscount = matchedOffer ? Math.round((subtotal * matchedOffer.discount_pct) / 100) : 0;
  const estTotal = Math.max(0, subtotal - estDiscount);

  const handleToggleSeat = (label, zone) => {
    setSelectedSeats((prev) => {
      const exists = prev.includes(label);
      const next = exists ? prev.filter((s) => s !== label) : [...prev, label];
      setQty(next.length > 0 ? Math.max(1, next.length) : 1);
      if (tiers.length > 0 && next.length === 1 && zone?.tier_name && zone.tier_name !== "Standard") {
        setSelectedTierName(zone.tier_name);
      }
      return next;
    });
  };

  const handleConfirm = async () => {
    setSubmitting(true);
    try {
      let ok = false;
      if (selectedSeats.length > 0) {
        const chosenTiers = [...new Set(selectedSeats.map((lbl) => seatZoneMap[lbl]?.tier_name).filter(Boolean))];
        const singleTier = chosenTiers.length === 1 && tiers.some((t) => t.name === chosenTiers[0]) ? chosenTiers[0] : null;
        ok = await onBook(event, qty, promo.trim(), singleTier, selectedSeats);
      } else if (activeTier) {
        ok = await onBook(event, qty, promo.trim(), activeTier.name);
      } else {
        ok = await onBook(event, qty, promo.trim());
      }
      if (ok === false) {
        setSelectedSeats([]);
        refreshSeatLayout();
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section className="animate-panel-in text-left">
      <Button variant="ghost" size="sm" className="mb-5" onClick={onBack}>
        ← Back to Events
      </Button>

      {/* Hero Artwork Banner */}
      <div className="relative mb-6 overflow-hidden rounded-3xl border border-white/15 bg-ink-850 shadow-2xl">
        <div className="relative h-56 sm:h-64">
          <img src={bannerImg} alt={event.name} className="h-full w-full object-cover" />
          <div className="absolute inset-0 bg-linear-to-t from-ink-950 via-ink-950/60 to-transparent" />
          <div className="absolute inset-x-6 bottom-5 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
            <div>
              <div className="mb-2 flex flex-wrap items-center gap-2">
                <span className="rounded-full border border-white/20 bg-white/10 px-3 py-1 text-xs font-extrabold text-white backdrop-blur-md">
                  {event.category}
                </span>
                <span className="rounded-full border border-purple-400/40 bg-purple-500/20 px-3 py-1 text-xs font-extrabold text-purple-200 backdrop-blur-md">
                  {event.event_code}
                </span>
              </div>
              <h1 className="font-display text-2xl font-black text-white sm:text-4xl">
                {event.name}
              </h1>
              <p className="mt-1 text-sm text-slate-200">
                {event.venue} · {formatEventDate(event.date_time)}
              </p>
            </div>
            <div className="rounded-2xl border border-white/15 bg-ink-950/80 px-4 py-2.5 backdrop-blur-md">
              <span className="block text-[11px] text-slate-400">{catMeta.unitLabel} Available</span>
              <strong className="font-display text-lg font-extrabold tabular-nums text-emerald-400">
                {status.isSoldOut ? "Sold Out" : `${event.seats_available} left`}
              </strong>
            </div>
          </div>
        </div>
      </div>

      {/* 2-Column Details + Checkout */}
      <div className="grid gap-6 lg:grid-cols-[1.2fr_0.8fr]">
        <div className="flex flex-col gap-5">
          {/* Interactive Ticket Tiers */}
          {tiers.length > 0 && (
            <Panel>
              <h2 className="font-display mb-1 text-lg font-bold text-white">
                {catMeta.tierHeading}
              </h2>
              <p className="mb-3.5 text-xs text-slate-400">
                Choose your seating category for live pricing &amp; availability.
              </p>
              <div className="grid gap-3 sm:grid-cols-3">
                {tiers.map((tier) => {
                  const selected = tier.name === activeTier?.name;
                  const sold = tier.seats_available <= 0;
                  return (
                    <button
                      key={tier.name}
                      type="button"
                      disabled={sold}
                      onClick={() => {
                        setSelectedTierName(tier.name);
                        setSelectedSeats([]);
                        setQty(1);
                      }}
                      className={`rounded-2xl border p-3.5 text-left transition ${
                        selected
                          ? "border-fuchsia-400 bg-fuchsia-500/15 shadow-[0_0_20px_rgb(217_70_239/0.25)]"
                          : "border-white/10 bg-white/5 hover:border-white/25"
                      } disabled:opacity-45`}
                    >
                      <div className="flex items-center justify-between">
                        <strong className="text-sm text-white">{tier.name}</strong>
                        <span className="text-[11px] font-bold tabular-nums text-emerald-400">
                          {sold ? "Sold Out" : `${tier.seats_available} left`}
                        </span>
                      </div>
                      <div className="font-display mt-1.5 text-lg font-black tabular-nums text-cyan-300">
                        {formatINR(tier.price)}
                      </div>
                    </button>
                  );
                })}
              </div>
            </Panel>
          )}

          {/* Interactive 3D Seat & Table Selector */}
          {seatLayout && (
            <div className="flex flex-col gap-3">
              <SeatMap3D
                layout={seatLayout}
                selectedTierName={selectedTierName}
                selectedSeats={selectedSeats}
                onToggleSeat={handleToggleSeat}
                colorMode={colorMode}
                disabled={status.isStarted || status.isSoldOut}
              />
              {selectedSeats.length > 0 && (
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-lime-400/40 bg-lime-400/10 px-4 py-3 text-xs">
                  <div>
                    <span className="font-bold text-lime-400">
                      Selected ({selectedSeats.length}):{" "}
                    </span>
                    <span className="font-mono font-bold text-white">
                      {selectedSeats.join(", ")}
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => {
                        setSelectedSeats([]);
                        setQty(1);
                      }}
                    >
                      Clear seats
                    </Button>
                    <Button
                      size="sm"
                      disabled={!canBookSelection || submitting}
                      onClick={handleConfirm}
                    >
                      Proceed to Instant Checkout · {formatINR(estTotal)} →
                    </Button>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Attendee / User Details */}
          <Panel>
            <h2 className="font-display mb-1 text-lg font-bold text-white">Attendee Details</h2>
            <p className="mb-4 text-xs text-slate-400">
              Your digital QR e-ticket will be issued to this StagePass account.
            </p>
            <div className="grid gap-3 sm:grid-cols-3">
              <div className="rounded-xl border border-white/10 bg-white/5 p-3">
                <span className="text-[11px] text-slate-400">Full Name</span>
                <div className="truncate text-sm font-bold text-white">{displayName}</div>
              </div>
              <div className="rounded-xl border border-white/10 bg-white/5 p-3">
                <span className="text-[11px] text-slate-400">Email</span>
                <div className="truncate text-sm font-bold text-white">{user?.sub}</div>
              </div>
              <div className="rounded-xl border border-white/10 bg-white/5 p-3">
                <span className="text-[11px] text-slate-400">Account Role</span>
                <div className="text-sm font-bold text-purple-300 uppercase">{user?.role}</div>
              </div>
            </div>
          </Panel>

          {/* Offers & Discounts */}
          <Panel>
            <h2 className="font-display mb-1 text-lg font-bold text-white">
              Available Offers &amp; Promo Codes
            </h2>
            <p className="mb-4 text-xs text-slate-400">
              Tap an offer to apply it automatically, or enter a custom code below.
            </p>
            <div className="flex flex-col gap-3">
              {offers.map((offer) => {
                const minReq = offer.min_tickets ?? 1;
                const eligible = qty >= minReq;
                const applied = promo.trim().toUpperCase() === offer.code;
                return (
                  <div
                    key={offer.code}
                    className={`flex flex-wrap items-center justify-between gap-3 rounded-2xl border p-3.5 transition ${
                      applied
                        ? "border-emerald-400/50 bg-emerald-500/10"
                        : "border-white/10 bg-white/5"
                    }`}
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <code className="rounded bg-amber-400/15 px-2 py-0.5 font-mono text-xs font-extrabold text-amber-300">
                          {offer.code}
                        </code>
                        <span className="rounded-full bg-fuchsia-500/20 px-2 py-0.5 text-[10px] font-bold text-fuchsia-300">
                          {offer.discount_pct}% OFF
                        </span>
                      </div>
                      <div className="mt-1 text-sm font-bold text-white">
                        {offer.discount_pct}% Instant Discount
                      </div>
                      <div className="text-xs text-slate-400">
                        {eligible
                          ? minReq > 1
                            ? `Unlocked with ${qty} tickets!`
                            : "Valid on all upcoming live shows & summits"
                          : `Add ${minReq - qty} more ticket(s) to unlock (${minReq}+ required)`}
                      </div>
                    </div>
                    <Button
                      variant={applied ? "ghost" : "primary"}
                      size="sm"
                      disabled={!eligible && !applied}
                      onClick={() => setPromo(applied ? "" : offer.code)}
                    >
                      {applied ? "Applied ✓" : `Apply ${offer.code}`}
                    </Button>
                  </div>
                );
              })}

              <div className="mt-1">
                <input
                  type="text"
                  placeholder="Or enter promo code (e.g. WELCOME20)"
                  aria-label="Promo code"
                  value={promo}
                  onChange={(e) => setPromo(e.target.value.toUpperCase())}
                  className={INPUT_CLASS}
                />
              </div>
            </div>
          </Panel>
        </div>

        {/* Right: Order Summary & Confirm */}
        <Panel className="h-fit lg:sticky lg:top-6">
          <div className="mb-4 flex items-center justify-between gap-2">
            <h2 className="font-display text-xl font-extrabold text-white">Order Summary</h2>
            {holdSecondsLeft !== null && canBookSelection && (
              <span
                className={`rounded-full px-2.5 py-1 text-[11px] font-bold tabular-nums ${
                  holdSecondsLeft > 0
                    ? "border border-emerald-400/40 bg-emerald-500/15 text-emerald-300"
                    : "border border-amber-400/40 bg-amber-500/15 text-amber-300"
                }`}
              >
                {holdSecondsLeft > 0
                  ? `Reserved ${String(Math.floor(holdSecondsLeft / 60)).padStart(2, "0")}:${String(
                      holdSecondsLeft % 60
                    ).padStart(2, "0")}`
                  : "Hold expired"}
              </span>
            )}
          </div>

          <div className="mb-4 flex items-center justify-between rounded-2xl border border-white/10 bg-white/5 p-3.5">
            <div>
              <span className="block text-xs text-slate-400">
                {activeTier ? `${activeTier.name} Tier` : `Select ${catMeta.unitLabel}`}
              </span>
              <strong className="text-sm tabular-nums text-white">
                {formatINR(unitPrice)} / {catMeta.unitSingular}
              </strong>
            </div>
            <div className="inline-flex items-center rounded-xl border border-white/15 bg-ink-950/60">
              <button
                type="button"
                aria-label="Decrease tickets"
                disabled={!canBookSelection || qty <= 1}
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
                disabled={!canBookSelection}
                value={qty}
                onChange={(e) => setQty(clampQty(e.target.value))}
                className="w-11 [appearance:textfield] bg-transparent text-center text-sm font-bold text-white outline-none disabled:opacity-40 [&::-webkit-inner-spin-button]:appearance-none"
              />
              <button
                type="button"
                aria-label="Increase tickets"
                disabled={!canBookSelection || qty >= maxQty}
                onClick={() => setQty(qty + 1)}
                className="h-9 w-8 font-bold text-white disabled:opacity-40"
              >
                +
              </button>
            </div>
          </div>

          <div className="mb-5 flex flex-col gap-2.5 border-y border-white/10 py-4 text-sm tabular-nums">
            <div className="flex justify-between text-slate-300">
              <span>Subtotal ({qty} × {formatINR(unitPrice)})</span>
              <span>{formatINR(subtotal)}</span>
            </div>
            {estDiscount > 0 && (
              <div className="flex justify-between font-semibold text-emerald-400">
                <span>Promo ({promo.trim()})</span>
                <span>−{formatINR(estDiscount)}</span>
              </div>
            )}
            <div className="flex justify-between text-base font-extrabold text-white">
              <span>Total Payable</span>
              <span className="font-display text-xl tabular-nums">{formatINR(estTotal)}</span>
            </div>
          </div>

          <Button
            size="lg"
            disabled={!canBookSelection || submitting}
            onClick={handleConfirm}
          >
            {submitting
              ? "Confirming Seats..."
              : status.isStarted
                ? "Event Started"
                : availableForSelection <= 0
                  ? "Sold Out"
                  : `Confirm & Book · ${formatINR(estTotal)}`}
          </Button>
          <p className="mt-3 text-center text-[11px] text-slate-400">
            Protected by PostgreSQL row locks &amp; idempotent retry keys.
          </p>
        </Panel>
      </div>
    </section>
  );
}

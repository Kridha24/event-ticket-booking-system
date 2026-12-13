import { useState } from "react";
import { api } from "../api";
import { formatINR } from "../lib/format";
import Button from "./ui/Button";
import { INPUT_CLASS } from "./ui/Field";
import { Panel, SectionHeader } from "./ui/Layout";

function StatCard({ label, value, sub, accent = "text-white" }) {
  return (
    <Panel className="transition hover:-translate-y-0.5 hover:border-white/20">
      <span className="block text-[11px] font-bold tracking-wider text-slate-400 uppercase">
        {label}
      </span>
      <h2 className={`font-display mt-1.5 text-2xl font-black tabular-nums ${accent}`}>{value}</h2>
      {sub && <span className="mt-1 block text-xs text-slate-400">{sub}</span>}
    </Panel>
  );
}

/**
 * Full-stack Admin Control Center:
 * - Backend Health & PostgreSQL status
 * - Financial Telemetry: Gross Revenue, Promo Discounts Given, Cancelled Value, Avg Order Value
 * - User & Capacity Telemetry: Registered Users, Admins, Overall Occupancy %
 * - Per-Event Revenue & Occupancy breakdown
 * - Registered Users Directory + Promo Codes + Recent Customer Bookings Feed
 */
export default function AdminDashboard({
  analytics,
  health,
  promos = [],
  allBookings = [],
  users = [],
  events = [],
  onEditEvent,
  onDeleteEvent,
  onRefresh,
  onNavigate,
}) {
  const dbHealthy = health?.database === "connected";
  const [scanToken, setScanToken] = useState("");
  const [scanResult, setScanResult] = useState(null);
  const [scanning, setScanning] = useState(false);

  const handleUseMyTicket = async () => {
    setScanning(true);
    try {
      let confirmed = allBookings.find((b) => b.status === "confirmed");
      if (!confirmed && api.getMyBookings) {
        const mine = await api.getMyBookings();
        confirmed = mine.find((b) => b.status === "confirmed");
      }
      if (!confirmed) {
        setScanResult({ status: "INVALID", message: "No confirmed ticket found to autofill." });
        return;
      }
      const pass = await api.getBookingPass(confirmed.id);
      if (pass?.token) {
        setScanToken(pass.token);
      }
    } catch (err) {
      setScanResult({ status: "INVALID", message: err.message });
    } finally {
      setScanning(false);
    }
  };

  const handleVerifyPass = async (e) => {
    e.preventDefault();
    if (!scanToken.trim()) return;
    setScanning(true);
    try {
      const verifyFn = api.verifyTicket ?? api.verifyPass;
      const res = await verifyFn(scanToken.trim());
      setScanResult(res);
      if (res.status === "VALID_CHECKED_IN") {
        onRefresh?.();
      }
    } catch (err) {
      setScanResult({ status: "INVALID", message: err.message });
    } finally {
      setScanning(false);
    }
  };

  return (
    <section className="text-left">
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <SectionHeader
          className="mb-0"
          title="Admin Control Center"
          subtitle="Complete backend telemetry: financials, discounts, cancellations, registered users, and live DB health."
        />
        <div className="flex flex-wrap gap-2">
          <Button variant="ghost" size="sm" onClick={onRefresh}>
            ↻ Refresh Data
          </Button>
          <Button size="sm" onClick={() => onNavigate("admin")}>
            + Host New Event
          </Button>
        </div>
      </div>

      {/* Primary KPIs */}
      <div className="mb-4 grid gap-3.5 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Backend & PostgreSQL"
          value={dbHealthy ? "Connected" : "Checking..."}
          sub="GET /health · SELECT 1 + FOR UPDATE locks"
          accent={dbHealthy ? "text-emerald-400" : "text-amber-300"}
        />
        <StatCard
          label="Gross Confirmed Revenue"
          value={analytics ? formatINR(analytics.total_revenue) : "—"}
          sub={`Avg Order: ${analytics ? formatINR(analytics.avg_order_value ?? 0) : "—"}`}
          accent="text-cyan-300"
        />
        <StatCard
          label="Registered Users"
          value={analytics ? `${analytics.total_users ?? users.length}` : "—"}
          sub={`${analytics?.total_admins ?? 1} Admin(s) · ${(analytics?.total_users ?? 0) - (analytics?.total_admins ?? 0)} Customer(s)`}
          accent="text-indigo-300"
        />
        <StatCard
          label="Overall Seat Occupancy"
          value={analytics ? `${analytics.overall_occupancy_pct ?? 0}%` : "—"}
          sub={`${analytics?.total_tickets_sold ?? 0} / ${analytics?.total_capacity ?? 0} seats sold`}
          accent="text-fuchsia-300"
        />
      </div>

      {/* Secondary Financial & Booking Telemetry */}
      <div className="mb-6 grid gap-3.5 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Promo Discounts Given"
          value={analytics ? formatINR(analytics.total_discount_given ?? 0) : "—"}
          sub={`${promos.length} active promo code(s)`}
          accent="text-amber-300"
        />
        <StatCard
          label="Cancelled / Refunded Value"
          value={analytics ? formatINR(analytics.cancelled_revenue ?? 0) : "—"}
          sub={`${analytics?.cancelled_bookings_count ?? 0} cancelled booking(s)`}
          accent="text-rose-400"
        />
        <StatCard
          label="Confirmed Bookings"
          value={analytics ? `${analytics.confirmed_bookings_count ?? 0}` : "—"}
          sub={`${allBookings.length} total booking records`}
          accent="text-emerald-400"
        />
        <StatCard
          label="Hosted Events"
          value={analytics ? `${analytics.total_events}` : "—"}
          sub="Upcoming & active catalog"
          accent="text-white"
        />
      </div>

      {/* Live Concurrency & Operational Telemetry */}
      {analytics?.telemetry && (
        <Panel className="mb-6">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="font-display text-lg font-extrabold text-white">
                Live Concurrency &amp; Telemetry Feed
              </h3>
              <p className="text-xs text-slate-400">
                Real-time row-lock holds, idempotent retry deduplications, waitlist promotions, and gate check-ins.
              </p>
            </div>
          </div>
          <div className="mb-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div className="rounded-xl border border-white/10 bg-white/5 p-3">
              <span className="text-[11px] text-slate-400">Active 5m Holds</span>
              <div className="font-display text-xl font-black tabular-nums text-cyan-300">
                {analytics.active_seat_holds ?? 0}
              </div>
            </div>
            <div className="rounded-xl border border-white/10 bg-white/5 p-3">
              <span className="text-[11px] text-slate-400">Checked-In Passes</span>
              <div className="font-display text-xl font-black tabular-nums text-emerald-400">
                {analytics.checked_in_count ?? 0}
              </div>
            </div>
            <div className="rounded-xl border border-white/10 bg-white/5 p-3">
              <span className="text-[11px] text-slate-400">Idempotent Replays</span>
              <div className="font-display text-xl font-black tabular-nums text-fuchsia-300">
                {analytics.telemetry.idempotent_replays ?? 0}
              </div>
            </div>
            <div className="rounded-xl border border-white/10 bg-white/5 p-3">
              <span className="text-[11px] text-slate-400">Waitlist Queue</span>
              <div className="font-display text-xl font-black tabular-nums text-amber-300">
                {analytics.waitlist_waiting_count ?? 0} waiting · {analytics.waitlist_notified_count ?? 0} notified
              </div>
            </div>
          </div>

          {analytics.telemetry.recent_events?.length > 0 && (
            <div className="max-h-40 divide-y divide-white/10 overflow-y-auto text-xs">
              {analytics.telemetry.recent_events.map((ev, idx) => (
                <div key={`${ev.timestamp}-${idx}`} className="flex flex-wrap items-center justify-between gap-2 py-2">
                  <div className="flex items-center gap-2">
                    <span className="rounded-full bg-indigo-500/20 px-2 py-0.5 font-mono text-[10px] font-bold text-indigo-300">
                      {ev.action}
                    </span>
                    <span className="text-slate-200">{ev.detail}</span>
                  </div>
                  <span className="font-mono text-[10px] text-slate-400">
                    {new Date(ev.timestamp).toLocaleTimeString("en-IN")}
                  </span>
                </div>
              ))}
            </div>
          )}
        </Panel>
      )}

      {/* Gate Check-In Scanner */}
      <Panel className="mb-6">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="font-display text-lg font-extrabold text-white">
              Gate Check-In Scanner
            </h3>
            <p className="text-xs text-slate-400">
              Verify HMAC-signed QR pass tokens (e.g. <code className="font-mono">SP-12-...</code>) to prevent duplicate entry.
            </p>
          </div>
        </div>
        <form onSubmit={handleVerifyPass} className="flex flex-col gap-2.5 sm:flex-row">
          <input
            type="text"
            placeholder="Paste RS256 ticket token or SP-<id>-<hmac>"
            aria-label="Pass token"
            value={scanToken}
            onChange={(e) => setScanToken(e.target.value)}
            className={`${INPUT_CLASS} flex-1 font-mono text-xs`}
          />
          <Button type="button" variant="ghost" disabled={scanning} onClick={handleUseMyTicket}>
            Use My Ticket
          </Button>
          <Button type="submit" disabled={scanning}>
            {scanning ? "Verifying..." : "Verify & Check In"}
          </Button>
        </form>
        {scanResult && (
          <div
            role="status"
            data-testid="gate-scan-result"
            className={`mt-3 rounded-xl border p-3 text-xs ${
              scanResult.status === "VALID_CHECKED_IN"
                ? "border-emerald-400/40 bg-emerald-500/15 text-emerald-300"
                : scanResult.status === "ALREADY_CHECKED_IN"
                  ? "border-amber-400/40 bg-amber-500/15 text-amber-300"
                  : "border-red-400/40 bg-red-500/15 text-red-300"
            }`}
          >
            <div className="font-extrabold uppercase">
              {scanResult.status.replaceAll("_", " ")} — {scanResult.message}
            </div>
            {scanResult.event_name && (
              <div className="mt-1 text-slate-200">
                {scanResult.event_name} · {scanResult.attendee_name || scanResult.attendee_email} ·{" "}
                {scanResult.tickets} ticket(s)
                {scanResult.seat_labels?.length > 0 && (
                  <span className="ml-1 font-mono font-bold text-lime-300">
                    ({scanResult.seat_labels.join(", ")})
                  </span>
                )}
              </div>
            )}
          </div>
        )}
      </Panel>

      {/* Event Revenue & Occupancy */}
      {analytics && (
        <Panel className="mb-6">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h3 className="font-display text-lg font-extrabold text-white">
                Event Revenue &amp; Seat Occupancy
              </h3>
              <p className="text-xs text-slate-400">
                Real-time SQL aggregation across all hosted events.
              </p>
            </div>
            <Button variant="ghost" size="sm" onClick={() => onNavigate("discover")}>
              Manage Inventory →
            </Button>
          </div>
          <div className="flex flex-col gap-3.5">
            {analytics.events.map((item) => (
              <div
                key={item.event_id}
                className="border-b border-white/10 pb-3 last:border-0 last:pb-0"
              >
                <div className="mb-1.5 flex flex-wrap justify-between gap-2 text-sm">
                  <strong>
                    {item.name}{" "}
                    <span className="font-normal text-slate-400">
                      ({item.event_code} · {item.category})
                    </span>
                  </strong>
                  <span className="tabular-nums text-slate-300">
                    {item.tickets_sold} sold · {item.seats_available} left ({item.occupancy_pct}%) ·{" "}
                    <strong className="text-white">{formatINR(item.revenue)}</strong>
                  </span>
                </div>
                <div className="h-2 overflow-hidden rounded-full bg-white/10">
                  <div
                    className="h-full bg-linear-to-r from-indigo-500 via-fuchsia-500 to-cyan-400 transition-all"
                    style={{ width: `${item.occupancy_pct}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </Panel>
      )}

      {/* Manage Listed Shows */}
      <Panel className="mb-6">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="font-display text-lg font-extrabold text-white">
              Manage Listed Shows
            </h3>
            <p className="text-xs text-slate-400">
              Edit show details, capacity, or remove cancelled listings.
            </p>
          </div>
          <Button size="sm" onClick={() => onNavigate?.("admin")}>
            + List New Show
          </Button>
        </div>
        {events.length === 0 ? (
          <p className="text-xs text-slate-400">No shows listed yet.</p>
        ) : (
          <div className="divide-y divide-white/10">
            {events.map((ev) => (
              <div
                key={ev.id}
                className="flex flex-wrap items-center justify-between gap-3 py-3 text-xs"
              >
                <div className="min-w-0">
                  <div className="font-bold text-white">{ev.name}</div>
                  <div className="text-slate-400">
                    {ev.event_code} · {ev.category} · {ev.venue} · {ev.seats_available} seats left ·{" "}
                    {formatINR(ev.price)}
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <Button variant="ghost" size="sm" onClick={() => onEditEvent?.(ev)}>
                    Edit
                  </Button>
                  <Button variant="danger" size="sm" onClick={() => onDeleteEvent?.(ev)}>
                    Delete
                  </Button>
                </div>
              </div>
            ))}
          </div>
        )}
      </Panel>

      {/* Registered Users + Promo Codes + Recent Customer Bookings */}
      <div className="grid gap-6 lg:grid-cols-3">
        <Panel>
          <h3 className="font-display mb-3 text-lg font-extrabold text-white">
            Registered Users ({users.length})
          </h3>
          {users.length === 0 ? (
            <p className="text-xs text-slate-400">No users found.</p>
          ) : (
            <div className="max-h-72 divide-y divide-white/10 overflow-y-auto text-xs">
              {users.map((u) => (
                <div key={u.id} className="flex items-center justify-between gap-2 py-2.5">
                  <div className="min-w-0">
                    <div className="truncate font-bold text-white">{u.name}</div>
                    <div className="truncate text-slate-400">{u.email}</div>
                  </div>
                  <span
                    className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${
                      u.role === "admin"
                        ? "bg-purple-500/20 text-purple-300"
                        : "bg-cyan-500/20 text-cyan-300"
                    }`}
                  >
                    {u.role}
                  </span>
                </div>
              ))}
            </div>
          )}
        </Panel>

        <Panel>
          <div className="mb-3 flex items-center justify-between">
            <h3 className="font-display text-lg font-extrabold text-white">Promo Codes</h3>
            <Button variant="ghost" size="sm" onClick={() => onNavigate("admin")}>
              + Add Promo
            </Button>
          </div>
          {promos.length === 0 ? (
            <p className="text-xs text-slate-400">No promo codes created yet.</p>
          ) : (
            <div className="divide-y divide-white/10 text-xs">
              {promos.map((p) => (
                <div key={p.id} className="flex items-center justify-between py-2.5">
                  <div>
                    <code className="font-mono text-sm font-bold text-amber-300">{p.code}</code>
                    <span className="ml-2 text-slate-400">{p.discount_pct}% OFF</span>
                  </div>
                  <span className="rounded-full border border-white/10 bg-white/5 px-2.5 py-0.5 font-semibold text-slate-200">
                    {p.used_count} / {p.max_uses} used
                  </span>
                </div>
              ))}
            </div>
          )}
        </Panel>

        <Panel>
          <h3 className="font-display mb-3 text-lg font-extrabold text-white">
            Recent Customer Bookings
          </h3>
          {allBookings.length === 0 ? (
            <p className="text-xs text-slate-400">No customer bookings recorded yet.</p>
          ) : (
            <div className="max-h-72 overflow-x-auto overflow-y-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-white/10 text-slate-400">
                    <th className="py-2 pr-2">ID</th>
                    <th className="py-2 pr-2">Event</th>
                    <th className="py-2 pr-2">Qty</th>
                    <th className="py-2 pr-2">Total</th>
                    <th className="py-2">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/10 text-slate-200">
                  {allBookings.map((b) => (
                    <tr key={b.id}>
                      <td className="py-2 pr-2 font-mono text-slate-400">#{b.id}</td>
                      <td className="py-2 pr-2 font-semibold text-white">
                        {b.event?.name ?? `#${b.event_id}`}
                      </td>
                      <td className="py-2 pr-2">{b.tickets}</td>
                      <td className="py-2 pr-2 font-semibold">{formatINR(b.total_price)}</td>
                      <td className="py-2">
                        <span
                          className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${
                            b.status === "confirmed"
                              ? "bg-emerald-500/20 text-emerald-300"
                              : "bg-red-500/20 text-red-300"
                          }`}
                        >
                          {b.status}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Panel>
      </div>
    </section>
  );
}

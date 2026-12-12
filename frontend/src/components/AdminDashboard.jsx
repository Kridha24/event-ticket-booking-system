import { formatINR } from "../lib/format";
import Button from "./ui/Button";
import { Panel, SectionHeader } from "./ui/Layout";

function StatCard({ label, value, sub, accent = "text-white" }) {
  return (
    <Panel className="transition hover:-translate-y-0.5 hover:border-white/20">
      <span className="block text-[11px] font-bold tracking-wider text-slate-400 uppercase">
        {label}
      </span>
      <h2 className={`font-display mt-1.5 text-2xl font-black ${accent}`}>{value}</h2>
      {sub && <span className="mt-1 block text-xs text-slate-400">{sub}</span>}
    </Panel>
  );
}

/**
 * Full-stack Admin Control Center:
 * - Backend Health & Infrastructure status
 * - Live Revenue, Tickets Sold, Active Events & Promo Redemptions
 * - Per-Event Inventory & Occupancy breakdown
 * - Global Customer Bookings Feed across all users
 */
export default function AdminDashboard({
  analytics,
  health,
  promos = [],
  allBookings = [],
  onRefresh,
  onNavigate,
}) {
  const dbHealthy = health?.database === "connected";

  return (
    <section className="text-left">
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <SectionHeader
          className="mb-0"
          title="Admin Control Center"
          subtitle="Live backend health, revenue analytics, inventory occupancy, promos, and all customer bookings."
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

      {/* KPI Cards */}
      <div className="mb-6 grid gap-3.5 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Backend & PostgreSQL"
          value={dbHealthy ? "Connected" : "Checking..."}
          sub="GET /health · SELECT 1 + FOR UPDATE locks"
          accent={dbHealthy ? "text-emerald-400" : "text-amber-300"}
        />
        <StatCard
          label="Gross Confirmed Revenue"
          value={analytics ? formatINR(analytics.total_revenue) : "—"}
          sub="Confirmed bookings total"
          accent="text-cyan-300"
        />
        <StatCard
          label="Total Tickets Sold"
          value={analytics ? analytics.total_tickets_sold : "—"}
          sub={`${allBookings.length} total booking records`}
          accent="text-fuchsia-300"
        />
        <StatCard
          label="Active Events & Promos"
          value={analytics ? `${analytics.total_events} / ${promos.length}` : "—"}
          sub="Live events / Promo codes"
          accent="text-amber-300"
        />
      </div>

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
                  <span className="text-slate-300">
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

      {/* 2-Col: Active Promos + Global Bookings Feed */}
      <div className="grid gap-6 lg:grid-cols-[0.8fr_1.2fr]">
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
            <div className="max-h-80 overflow-x-auto overflow-y-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-white/10 text-slate-400">
                    <th className="py-2 pr-3">ID</th>
                    <th className="py-2 pr-3">Event</th>
                    <th className="py-2 pr-3">User</th>
                    <th className="py-2 pr-3">Qty</th>
                    <th className="py-2 pr-3">Total</th>
                    <th className="py-2">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/10 text-slate-200">
                  {allBookings.map((b) => (
                    <tr key={b.id}>
                      <td className="py-2 pr-3 font-mono text-slate-400">#{b.id}</td>
                      <td className="py-2 pr-3 font-semibold text-white">
                        {b.event?.name ?? `Event #${b.event_id}`}
                      </td>
                      <td className="py-2 pr-3 text-slate-400">User #{b.user_id}</td>
                      <td className="py-2 pr-3">{b.tickets}</td>
                      <td className="py-2 pr-3 font-semibold">{formatINR(b.total_price)}</td>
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

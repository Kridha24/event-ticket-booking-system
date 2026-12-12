import EventFormFields from "./EventFormFields";
import Button from "./ui/Button";
import { TextField } from "./ui/Field";
import { Panel, SectionHeader } from "./ui/Layout";

/**
 * Admin page for publishing new events and managing promo codes
 * (create, toggle active/inactive, delete).
 */
export default function HostAndPromoPage({
  eventForm,
  onEventFormChange,
  onCreateEvent,
  promoForm,
  onPromoFormChange,
  onCreatePromo,
  promos = [],
  onTogglePromo,
  onDeletePromo,
  onCancel,
  loading,
}) {
  return (
    <section className="max-w-3xl">
      <SectionHeader
        title="Host a New Event"
        subtitle="Published events immediately appear in the live marketplace."
      />

      <Panel as="form" onSubmit={onCreateEvent} className="flex flex-col gap-4">
        <EventFormFields value={eventForm} onChange={onEventFormChange} />
        <div className="mt-1.5 flex justify-end gap-2.5">
          <Button variant="ghost" onClick={onCancel}>
            Cancel
          </Button>
          <Button type="submit" disabled={loading}>
            {loading ? "Publishing..." : "Publish Event"}
          </Button>
        </div>
      </Panel>

      <SectionHeader
        className="mt-9"
        title="Manage Promo Codes"
        subtitle="Create, pause, or delete percentage discount coupons for checkout."
      />

      <Panel as="form" onSubmit={onCreatePromo} className="flex flex-col gap-4">
        <div className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-5">
          <TextField
            label="Code"
            placeholder="FESTIVE25"
            required
            value={promoForm.code}
            onChange={(e) => onPromoFormChange({ ...promoForm, code: e.target.value })}
          />
          <TextField
            label="Discount (%)"
            type="number"
            min="1"
            max="100"
            required
            value={promoForm.discount_pct}
            onChange={(e) => onPromoFormChange({ ...promoForm, discount_pct: e.target.value })}
          />
          <TextField
            label="Max Uses"
            type="number"
            min="1"
            required
            value={promoForm.max_uses}
            onChange={(e) => onPromoFormChange({ ...promoForm, max_uses: e.target.value })}
          />
          <TextField
            label="Min Tickets"
            type="number"
            min="1"
            required
            value={promoForm.min_tickets ?? "1"}
            onChange={(e) => onPromoFormChange({ ...promoForm, min_tickets: e.target.value })}
          />
          <TextField
            label="Expires At (Opt.)"
            type="datetime-local"
            value={promoForm.expires_at ?? ""}
            onChange={(e) => onPromoFormChange({ ...promoForm, expires_at: e.target.value })}
          />
        </div>
        <div className="flex justify-end">
          <Button type="submit" disabled={loading}>
            Create Promo Code
          </Button>
        </div>
        {promos.length > 0 && (
          <div className="mt-2 divide-y divide-white/10 text-[13px]">
            {promos.map((p) => (
              <div key={p.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5">
                <div className="flex items-center gap-2">
                  <code className="font-mono font-bold text-purple-300">{p.code}</code>
                  <span className="text-slate-300 tabular-nums">
                    {p.discount_pct}% OFF · {p.used_count}/{p.max_uses} used
                  </span>
                  <span
                    className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${
                      p.is_active !== false
                        ? "bg-emerald-500/20 text-emerald-400"
                        : "bg-slate-500/20 text-slate-400"
                    }`}
                  >
                    {p.is_active !== false ? "Active" : "Paused"}
                  </span>
                </div>
                <div className="flex items-center gap-1.5">
                  {onTogglePromo && (
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => onTogglePromo(p.id, p.is_active === false)}
                    >
                      {p.is_active !== false ? "Pause" : "Activate"}
                    </Button>
                  )}
                  {onDeletePromo && (
                    <Button variant="danger" size="sm" onClick={() => onDeletePromo(p)}>
                      Delete
                    </Button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </Panel>
    </section>
  );
}

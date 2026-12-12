import { EVENT_CATEGORIES } from "../lib/events";
import { SelectField, TextField } from "./ui/Field";

export const EMPTY_EVENT_FORM = {
  event_code: "",
  name: "",
  venue: "",
  category: EVENT_CATEGORIES[0],
  date_time: "",
  ticket_price: "",
  seats_available: "",
  useTiers: false,
  tiers: [
    { name: "VIP", price: "3500", seats_total: "20" },
    { name: "Gold", price: "1800", seats_total: "50" },
    { name: "General", price: "899", seats_total: "100" },
  ],
};

/**
 * Shared create/edit event fields. Controlled: `value` is the form object
 * (string inputs) and `onChange` receives the next object.
 */
export default function EventFormFields({ value, onChange }) {
  const set = (field) => (e) => onChange({ ...value, [field]: e.target.value });

  return (
    <>
      <div className="grid gap-3.5 sm:grid-cols-2">
        <TextField label="Event Code" placeholder="EVT-104" required value={value.event_code} onChange={set("event_code")} />
        <SelectField label="Category" options={EVENT_CATEGORIES} value={value.category} onChange={set("category")} />
      </div>
      <TextField
        label="Event Title"
        placeholder="Sunburn Arena Ft. Martin Garrix"
        required
        value={value.name}
        onChange={set("name")}
      />
      <TextField
        label="Venue & City"
        placeholder="Mahalaxmi Racecourse, Mumbai"
        required
        value={value.venue}
        onChange={set("venue")}
      />
      <div className="grid gap-3.5 sm:grid-cols-3">
        <TextField label="Date & Time" type="datetime-local" required value={value.date_time} onChange={set("date_time")} />
        <TextField
          label="Ticket Price (₹)"
          type="number"
          min="0"
          step="0.01"
          placeholder="1499"
          required={!value.useTiers}
          disabled={Boolean(value.useTiers)}
          value={value.ticket_price}
          onChange={set("ticket_price")}
        />
        <TextField
          label="Seats Available"
          type="number"
          min="0"
          step="1"
          placeholder="150"
          required={!value.useTiers}
          disabled={Boolean(value.useTiers)}
          value={value.seats_available}
          onChange={set("seats_available")}
        />
      </div>

      {Array.isArray(value.tiers) && (
        <div className="rounded-xl border border-white/10 bg-white/5 p-3">
          <label className="flex cursor-pointer items-center gap-2 text-xs font-bold text-slate-200">
            <input
              type="checkbox"
              checked={Boolean(value.useTiers)}
              onChange={(e) => onChange({ ...value, useTiers: e.target.checked })}
              className="size-4 accent-fuchsia-500"
            />
            <span>Configure Ticket Tiers (VIP / Gold / General)</span>
          </label>
          {value.useTiers && (
            <div className="mt-3 grid gap-2.5">
              {value.tiers.map((tier, idx) => (
                <div key={tier.name} className="grid grid-cols-3 gap-2">
                  <TextField
                    label="Tier"
                    value={tier.name}
                    onChange={(e) => {
                      const next = [...value.tiers];
                      next[idx] = { ...tier, name: e.target.value };
                      onChange({ ...value, tiers: next });
                    }}
                  />
                  <TextField
                    label="Price (₹)"
                    type="number"
                    min="0"
                    value={tier.price}
                    onChange={(e) => {
                      const next = [...value.tiers];
                      next[idx] = { ...tier, price: e.target.value };
                      onChange({ ...value, tiers: next });
                    }}
                  />
                  <TextField
                    label="Seats"
                    type="number"
                    min="0"
                    value={tier.seats_total}
                    onChange={(e) => {
                      const next = [...value.tiers];
                      next[idx] = { ...tier, seats_total: e.target.value };
                      onChange({ ...value, tiers: next });
                    }}
                  />
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </>
  );
}

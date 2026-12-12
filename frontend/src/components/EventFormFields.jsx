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
          required
          value={value.ticket_price}
          onChange={set("ticket_price")}
        />
        <TextField
          label="Seats Available"
          type="number"
          min="0"
          step="1"
          placeholder="150"
          required
          value={value.seats_available}
          onChange={set("seats_available")}
        />
      </div>
    </>
  );
}

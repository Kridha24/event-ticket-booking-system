import { useEffect, useState } from "react";
import { api } from "./api";
import "./App.css";

function parseJwt(token) {
  try {
    return JSON.parse(atob(token.split(".")[1]));
  } catch {
    return null;
  }
}

export default function App() {
  const [token, setToken] = useState(() => localStorage.getItem("token") || "");
  const [user, setUser] = useState(() =>
    localStorage.getItem("token") ? parseJwt(localStorage.getItem("token")) : null
  );
  const [events, setEvents] = useState([]);
  const [bookings, setBookings] = useState([]);
  const [ticketCounts, setTicketCounts] = useState({});
  const [authMode, setAuthMode] = useState("login");
  const [authForm, setAuthForm] = useState({ name: "", email: "", password: "" });
  const [eventForm, setEventForm] = useState({
    event_code: "",
    name: "",
    venue: "",
    category: "Concert",
    date_time: "",
    ticket_price: "",
    seats_available: "",
  });
  const [notice, setNotice] = useState({ type: "", text: "" });

  const showNotice = (type, text) => {
    setNotice({ type, text });
    setTimeout(() => setNotice({ type: "", text: "" }), 4000);
  };

  const loadEvents = async () => {
    try {
      const data = await api.getEvents();
      setEvents(data);
    } catch (err) {
      showNotice("error", err.message);
    }
  };

  const loadBookings = async () => {
    if (!token) return;
    try {
      const data = await api.getMyBookings();
      setBookings(data);
    } catch {
      setBookings([]);
    }
  };

  useEffect(() => {
    loadEvents();
  }, []);

  useEffect(() => {
    if (token) {
      setUser(parseJwt(token));
      loadBookings();
    } else {
      setUser(null);
      setBookings([]);
    }
  }, [token]);

  const handleAuthSubmit = async (e) => {
    e.preventDefault();
    try {
      if (authMode === "register") {
        await api.register(authForm);
        showNotice("success", "Account created. Please log in.");
        setAuthMode("login");
        setAuthForm({ ...authForm, password: "" });
      } else {
        const res = await api.login({
          email: authForm.email,
          password: authForm.password,
        });
        localStorage.setItem("token", res.access_token);
        setToken(res.access_token);
        setAuthForm({ name: "", email: "", password: "" });
        showNotice("success", "Logged in successfully.");
      }
    } catch (err) {
      showNotice("error", err.message);
    }
  };

  const handleLogout = () => {
    localStorage.removeItem("token");
    setToken("");
    showNotice("success", "Logged out.");
  };

  const handleCreateEvent = async (e) => {
    e.preventDefault();
    try {
      await api.createEvent({
        ...eventForm,
        date_time: new Date(eventForm.date_time).toISOString(),
        ticket_price: Number(eventForm.ticket_price),
        seats_available: Number(eventForm.seats_available),
      });
      setEventForm({
        event_code: "",
        name: "",
        venue: "",
        category: "Concert",
        date_time: "",
        ticket_price: "",
        seats_available: "",
      });
      loadEvents();
      showNotice("success", "Event published.");
    } catch (err) {
      showNotice("error", err.message);
    }
  };

  const handleDeleteEvent = async (id) => {
    try {
      await api.deleteEvent(id);
      loadEvents();
      showNotice("success", "Event removed.");
    } catch (err) {
      showNotice("error", err.message);
    }
  };

  const handleBook = async (eventId) => {
    const qty = Number(ticketCounts[eventId] || 1);
    try {
      await api.bookTickets({ event_id: eventId, tickets: qty });
      loadEvents();
      loadBookings();
      showNotice("success", `Booked ${qty} ticket(s).`);
    } catch (err) {
      showNotice("error", err.message);
    }
  };

  const handleCancelBooking = async (bookingId) => {
    try {
      await api.cancelBooking(bookingId);
      loadEvents();
      loadBookings();
      showNotice("success", "Booking cancelled and seats restored.");
    } catch (err) {
      showNotice("error", err.message);
    }
  };

  return (
    <div className="container">
      <header className="topbar">
        <div>
          <h1>StagePass</h1>
          <p className="subtitle">Event Ticket Booking System</p>
        </div>
        {user ? (
          <div className="user-pill">
            <span>
              {user.sub} <strong>({user.role})</strong>
            </span>
            <button className="btn-secondary" onClick={handleLogout}>
              Logout
            </button>
          </div>
        ) : (
          <span className="hint">Demo Admin: admin@example.com / Admin123!</span>
        )}
      </header>

      {notice.text && <div className={`notice ${notice.type}`}>{notice.text}</div>}

      {!user && (
        <section className="card auth-card">
          <div className="tabs">
            <button
              className={authMode === "login" ? "tab active" : "tab"}
              onClick={() => setAuthMode("login")}
            >
              Login
            </button>
            <button
              className={authMode === "register" ? "tab active" : "tab"}
              onClick={() => setAuthMode("register")}
            >
              Register
            </button>
          </div>
          <form onSubmit={handleAuthSubmit} className="form-grid">
            {authMode === "register" && (
              <input
                type="text"
                placeholder="Full Name"
                required
                value={authForm.name}
                onChange={(e) => setAuthForm({ ...authForm, name: e.target.value })}
              />
            )}
            <input
              type="email"
              placeholder="Email Address"
              required
              value={authForm.email}
              onChange={(e) => setAuthForm({ ...authForm, email: e.target.value })}
            />
            <input
              type="password"
              placeholder="Password"
              required
              value={authForm.password}
              onChange={(e) => setAuthForm({ ...authForm, password: e.target.value })}
            />
            <button type="submit" className="btn-primary">
              {authMode === "login" ? "Sign In" : "Create Account"}
            </button>
          </form>
        </section>
      )}

      {user?.role === "admin" && (
        <section className="card">
          <h2>Create New Event (Admin)</h2>
          <form onSubmit={handleCreateEvent} className="admin-grid">
            <input
              placeholder="Code (e.g. EVT-104)"
              required
              value={eventForm.event_code}
              onChange={(e) => setEventForm({ ...eventForm, event_code: e.target.value })}
            />
            <input
              placeholder="Event Title"
              required
              value={eventForm.name}
              onChange={(e) => setEventForm({ ...eventForm, name: e.target.value })}
            />
            <input
              placeholder="Venue"
              required
              value={eventForm.venue}
              onChange={(e) => setEventForm({ ...eventForm, venue: e.target.value })}
            />
            <select
              value={eventForm.category}
              onChange={(e) => setEventForm({ ...eventForm, category: e.target.value })}
            >
              <option value="Concert">Concert</option>
              <option value="Tech">Tech</option>
              <option value="Comedy">Comedy</option>
              <option value="Sports">Sports</option>
            </select>
            <input
              type="datetime-local"
              required
              value={eventForm.date_time}
              onChange={(e) => setEventForm({ ...eventForm, date_time: e.target.value })}
            />
            <input
              type="number"
              min="0"
              step="0.01"
              placeholder="Ticket Price (₹)"
              required
              value={eventForm.ticket_price}
              onChange={(e) => setEventForm({ ...eventForm, ticket_price: e.target.value })}
            />
            <input
              type="number"
              min="1"
              placeholder="Total Seats"
              required
              value={eventForm.seats_available}
              onChange={(e) =>
                setEventForm({ ...eventForm, seats_available: e.target.value })
              }
            />
            <button type="submit" className="btn-primary">
              Publish Event
            </button>
          </form>
        </section>
      )}

      <section>
        <h2>Upcoming Events</h2>
        {events.length === 0 ? (
          <p className="muted">No events available.</p>
        ) : (
          <div className="events-grid">
            {events.map((ev) => (
              <article key={ev.id} className="card event-card">
                <div className="event-meta">
                  <span className="badge">{ev.category}</span>
                  <span className="code">{ev.event_code}</span>
                </div>
                <h3>{ev.name}</h3>
                <p className="muted">{ev.venue}</p>
                <p className="muted">{new Date(ev.date_time).toLocaleString()}</p>
                <div className="price-row">
                  <strong>₹{ev.ticket_price}</strong>
                  <span>{ev.seats_available} seats left</span>
                </div>

                {user && (
                  <div className="action-row">
                    <input
                      type="number"
                      min="1"
                      max={ev.seats_available}
                      value={ticketCounts[ev.id] || 1}
                      onChange={(e) =>
                        setTicketCounts({ ...ticketCounts, [ev.id]: e.target.value })
                      }
                      disabled={ev.seats_available === 0}
                    />
                    <button
                      className="btn-primary"
                      disabled={ev.seats_available === 0}
                      onClick={() => handleBook(ev.id)}
                    >
                      {ev.seats_available === 0 ? "Sold Out" : "Book"}
                    </button>
                    {user.role === "admin" && (
                      <button
                        className="btn-danger"
                        onClick={() => handleDeleteEvent(ev.id)}
                      >
                        Delete
                      </button>
                    )}
                  </div>
                )}
              </article>
            ))}
          </div>
        )}
      </section>

      {user && (
        <section className="bookings-section">
          <h2>My Bookings</h2>
          {bookings.length === 0 ? (
            <p className="muted">You have not booked any tickets yet.</p>
          ) : (
            <div className="bookings-list">
              {bookings.map((b) => {
                const ev = events.find((item) => item.id === b.event_id);
                return (
                  <div key={b.id} className="card booking-row">
                    <div>
                      <strong>{ev ? ev.name : `Event #${b.event_id}`}</strong>
                      <p className="muted">
                        {b.tickets} ticket(s) · Total: ₹{b.total_price} · Status:{" "}
                        <span className={`status ${b.status}`}>{b.status}</span>
                      </p>
                    </div>
                    {b.status === "confirmed" && (
                      <button
                        className="btn-danger"
                        onClick={() => handleCancelBooking(b.id)}
                      >
                        Cancel
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </section>
      )}
    </div>
  );
}

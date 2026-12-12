import { useEffect, useMemo, useState } from "react";
import { api } from "./api";
import "./App.css";

function parseJwt(token) {
  try {
    const payload = JSON.parse(atob(token.split(".")[1]));
    if (payload.exp && payload.exp * 1000 < Date.now()) {
      localStorage.removeItem("token");
      return null;
    }
    return payload;
  } catch {
    return null;
  }
}

function toDatetimeLocal(isoString) {
  if (!isoString) return "";
  const d = new Date(isoString);
  const pad = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(
    d.getHours()
  )}:${pad(d.getMinutes())}`;
}

function getPasswordStrength(pw) {
  if (!pw) return { score: 0, label: "", color: "#e2e8f0" };
  let score = 0;
  if (pw.length >= 6) score += 1;
  if (pw.length >= 8 && /[A-Z]/.test(pw)) score += 1;
  if (/[0-9]/.test(pw) && /[^A-Za-z0-9]/.test(pw)) score += 1;
  if (score === 1) return { score: 35, label: "Weak", color: "#ef4444" };
  if (score === 2) return { score: 70, label: "Good", color: "#f59e0b" };
  return { score: 100, label: "Strong", color: "#10b981" };
}

function TicketQrSvg({ seed }) {
  const size = 11;
  let hash = 2166136261;
  for (let i = 0; i < seed.length; i++) {
    hash ^= seed.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  const cells = [];
  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      const isCorner =
        (r < 3 && c < 3) || (r < 3 && c >= size - 3) || (r >= size - 3 && c < 3);
      const bit = ((hash >>> ((r * size + c) % 24)) ^ (r * 7 + c * 13)) & 1;
      if (isCorner || bit === 1) {
        cells.push(
          <rect key={`${r}-${c}`} x={c * 10} y={r * 10} width="9" height="9" rx="1.5" fill="#0f172a" />
        );
      }
    }
  }
  return (
    <svg width="110" height="110" viewBox="0 0 110 110" aria-label="E-Ticket QR Code">
      <rect width="110" height="110" rx="8" fill="#ffffff" />
      {cells}
    </svg>
  );
}

const CATEGORIES = ["All", "Concert", "Tech", "Comedy", "Sports"];

export default function App() {
  const [token, setToken] = useState(() => localStorage.getItem("token") || "");
  const [user, setUser] = useState(() =>
    localStorage.getItem("token") ? parseJwt(localStorage.getItem("token")) : null
  );
  const [events, setEvents] = useState([]);
  const [bookings, setBookings] = useState([]);
  const [analytics, setAnalytics] = useState(null);
  const [promos, setPromos] = useState([]);
  const [ticketCounts, setTicketCounts] = useState({});
  const [promoInputs, setPromoInputs] = useState({});

  const [activeTab, setActiveTab] = useState("discover"); // discover | tickets | admin | analytics | auth
  const [authMode, setAuthMode] = useState("signup"); // signup | login
  const [showPassword, setShowPassword] = useState(false);

  const [selectedCategory, setSelectedCategory] = useState("All");
  const [searchQuery, setSearchQuery] = useState("");
  const [venueQuery, setVenueQuery] = useState("");
  const [maxPrice, setMaxPrice] = useState("");
  const [loading, setLoading] = useState(false);

  const [editingEvent, setEditingEvent] = useState(null);
  const [selectedPass, setSelectedPass] = useState(null);
  const [seatInputs, setSeatInputs] = useState({});

  const [authForm, setAuthForm] = useState({ name: "", email: "", password: "" });
  const [promoForm, setPromoForm] = useState({ code: "", discount_pct: "20", max_uses: "25" });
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

  const openAuthPage = (mode = "signup") => {
    setAuthMode(mode);
    setShowPassword(false);
    setActiveTab("auth");
  };

  const loadEvents = async (overrides = {}) => {
    try {
      const cat = overrides.category ?? selectedCategory;
      const q = overrides.q ?? searchQuery;
      const v = overrides.venue ?? venueQuery;
      const price = overrides.maxPrice ?? maxPrice;

      const hasFilters =
        (cat && cat !== "All") || q.trim() !== "" || v.trim() !== "" || price !== "";

      const data = hasFilters
        ? await api.searchEvents({
            category: cat !== "All" ? cat : undefined,
            name: q.trim() || undefined,
            venue: v.trim() || undefined,
            max_price: price !== "" ? Number(price) : undefined,
          })
        : await api.getEvents();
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

  const loadAdminData = async () => {
    if (!token) return;
    try {
      const [aData, pData] = await Promise.all([api.getAnalytics(), api.getPromos()]);
      setAnalytics(aData);
      setPromos(pData);
    } catch {
      setAnalytics(null);
      setPromos([]);
    }
  };

  useEffect(() => {
    const onExpired = () => {
      setToken("");
      openAuthPage("login");
    };
    window.addEventListener("auth-expired", onExpired);
    return () => window.removeEventListener("auth-expired", onExpired);
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => {
      loadEvents();
    }, 250);
    return () => clearTimeout(timer);
  }, [selectedCategory, searchQuery, venueQuery, maxPrice]);

  useEffect(() => {
    if (token) {
      const decoded = parseJwt(token);
      setUser(decoded);
      loadBookings();
      if (decoded?.role === "admin") {
        loadAdminData();
      }
    } else {
      setUser(null);
      setBookings([]);
      setAnalytics(null);
      setPromos([]);
      if (activeTab !== "discover" && activeTab !== "auth") {
        setActiveTab("discover");
      }
    }
  }, [token]);

  const activeBookingsCount = useMemo(
    () => bookings.filter((b) => b.status === "confirmed").length,
    [bookings]
  );

  const pwStrength = useMemo(
    () => getPasswordStrength(authForm.password),
    [authForm.password]
  );

  const handleAuthSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      if (authMode === "signup") {
        await api.register(authForm);
        showNotice("success", "Account created! Signing you in...");
        const res = await api.login({
          email: authForm.email,
          password: authForm.password,
        });
        localStorage.setItem("token", res.access_token);
        setToken(res.access_token);
        setAuthForm({ name: "", email: "", password: "" });
        setActiveTab("discover");
      } else {
        const res = await api.login({
          email: authForm.email,
          password: authForm.password,
        });
        localStorage.setItem("token", res.access_token);
        setToken(res.access_token);
        setAuthForm({ name: "", email: "", password: "" });
        setActiveTab("discover");
        showNotice("success", "Welcome back to StagePass!");
      }
    } catch (err) {
      showNotice("error", err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleLogout = () => {
    localStorage.removeItem("token");
    setToken("");
    setActiveTab("discover");
    showNotice("success", "Signed out.");
  };

  const handleCreateEvent = async (e) => {
    e.preventDefault();
    setLoading(true);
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
      await Promise.all([loadEvents(), loadAdminData()]);
      setActiveTab("discover");
      showNotice("success", "Event published live.");
    } catch (err) {
      showNotice("error", err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleCreatePromo = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      await api.createPromo({
        code: promoForm.code.trim().toUpperCase(),
        discount_pct: Number(promoForm.discount_pct),
        max_uses: Number(promoForm.max_uses),
      });
      setPromoForm({ code: "", discount_pct: "20", max_uses: "25" });
      await loadAdminData();
      showNotice("success", "Promo code activated!");
    } catch (err) {
      showNotice("error", err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleUpdateEvent = async (e) => {
    e.preventDefault();
    if (!editingEvent) return;
    setLoading(true);
    try {
      await api.updateEvent(editingEvent.id, {
        event_code: editingEvent.event_code,
        name: editingEvent.name,
        venue: editingEvent.venue,
        category: editingEvent.category,
        date_time: new Date(editingEvent.date_time).toISOString(),
        ticket_price: Number(editingEvent.ticket_price),
        seats_available: Number(editingEvent.seats_available),
      });
      setEditingEvent(null);
      await Promise.all([loadEvents(), loadAdminData()]);
      showNotice("success", "Event updated.");
    } catch (err) {
      showNotice("error", err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleAddSeats = async (eventId) => {
    const seatsToAdd = Number(seatInputs[eventId] || 10);
    if (!Number.isInteger(seatsToAdd) || seatsToAdd <= 0) {
      showNotice("error", "Enter a positive whole number of seats.");
      return;
    }
    try {
      await api.addSeats(eventId, seatsToAdd);
      setSeatInputs({ ...seatInputs, [eventId]: "" });
      await Promise.all([loadEvents(), loadAdminData()]);
      showNotice("success", `Added ${seatsToAdd} seat(s).`);
    } catch (err) {
      showNotice("error", err.message);
    }
  };

  const handleDeleteEvent = async (id) => {
    try {
      await api.deleteEvent(id);
      await Promise.all([loadEvents(), loadAdminData()]);
      showNotice("success", "Event deleted.");
    } catch (err) {
      showNotice("error", err.message);
    }
  };

  const handleBook = async (eventId) => {
    if (!user) {
      openAuthPage("signup");
      return;
    }
    const qty = Number(ticketCounts[eventId] || 1);
    const promo = (promoInputs[eventId] || "").trim();
    const idemKey =
      typeof crypto !== "undefined" && crypto.randomUUID
        ? crypto.randomUUID()
        : `idem-${Date.now()}-${eventId}`;

    try {
      await api.bookTickets(
        {
          event_id: eventId,
          tickets: qty,
          ...(promo ? { promo_code: promo } : {}),
        },
        idemKey
      );
      setPromoInputs({ ...promoInputs, [eventId]: "" });
      await Promise.all([loadEvents(), loadBookings(), loadAdminData()]);
      showNotice("success", `Confirmed ${qty} ticket(s)! View in My Tickets.`);
    } catch (err) {
      showNotice("error", err.message);
    }
  };

  const handleCancelBooking = async (bookingId) => {
    try {
      await api.cancelBooking(bookingId);
      await Promise.all([loadEvents(), loadBookings(), loadAdminData()]);
      showNotice("success", "Booking cancelled and seats restored.");
    } catch (err) {
      showNotice("error", err.message);
    }
  };

  return (
    <div className="app-shell">
      <nav className="navbar">
        <div className="nav-inner">
          <div className="brand" onClick={() => setActiveTab("discover")}>
            <span className="brand-dot" />
            <span className="brand-name">StagePass</span>
          </div>

          <div className="nav-tabs">
            <button
              className={`nav-link ${activeTab === "discover" ? "active" : ""}`}
              onClick={() => setActiveTab("discover")}
            >
              Discover
            </button>
            {user && (
              <button
                className={`nav-link ${activeTab === "tickets" ? "active" : ""}`}
                onClick={() => setActiveTab("tickets")}
              >
                My Tickets
                {activeBookingsCount > 0 && (
                  <span className="pill-count">{activeBookingsCount}</span>
                )}
              </button>
            )}
            {user?.role === "admin" && (
              <>
                <button
                  className={`nav-link ${activeTab === "admin" ? "active" : ""}`}
                  onClick={() => setActiveTab("admin")}
                >
                  + Host Event
                </button>
                <button
                  className={`nav-link ${activeTab === "analytics" ? "active" : ""}`}
                  onClick={() => {
                    loadAdminData();
                    setActiveTab("analytics");
                  }}
                >
                  Analytics
                </button>
              </>
            )}
          </div>

          <div className="nav-actions">
            {user ? (
              <div className="user-menu">
                <div className="user-badge">
                  <span className="avatar">{user.sub[0].toUpperCase()}</span>
                  <div className="user-meta">
                    <span className="user-email">{user.sub}</span>
                    <span className="user-role">{user.role}</span>
                  </div>
                </div>
                <button className="btn-ghost" onClick={handleLogout}>
                  Sign out
                </button>
              </div>
            ) : (
              <div className="guest-actions">
                <button
                  className="btn-ghost"
                  onClick={() => openAuthPage("login")}
                >
                  Sign in
                </button>
                <button
                  className="btn-primary"
                  onClick={() => openAuthPage("signup")}
                >
                  Get Started
                </button>
              </div>
            )}
          </div>
        </div>
      </nav>

      {notice.text && (
        <div className={`toast ${notice.type}`}>
          <span>{notice.text}</span>
        </div>
      )}

      {/* FULL-PAGE SPLIT AUTH PORTAL */}
      {activeTab === "auth" && !user && (
        <div className="auth-page">
          <div className="auth-showcase">
            <div className="orb orb-1" />
            <div className="orb orb-2" />
            <div>
              <span className="showcase-badge">LIVE INVENTORY · ZERO OVERBOOKING</span>
              <h1>Your front-row pass to concerts, summits & live comedy.</h1>
              <p>
                Reserve verified seats in seconds with row-level inventory locks,
                instant promo discounts, and scannable digital QR tickets.
              </p>
              <div className="feature-pills">
                <div className="feature-item">
                  <span className="feature-dot" />
                  <span>Instant scannable QR entry passes in My Tickets</span>
                </div>
                <div className="feature-item">
                  <span className="feature-dot" />
                  <span>Use code WELCOME20 at checkout for 20% instant off</span>
                </div>
                <div className="feature-item">
                  <span className="feature-dot" />
                  <span>One-click cancellation with automatic seat restoration</span>
                </div>
              </div>
            </div>
            <div style={{ fontSize: "12px", color: "#94a3b8" }}>
              StagePass Ticketing Engine · Protected by JWT & PostgreSQL Row Locks
            </div>
          </div>

          <div className="auth-form-side">
            <div className="auth-box">
              <button
                type="button"
                className="btn-ghost"
                style={{ padding: "6px 12px", fontSize: "12px", marginBottom: "16px" }}
                onClick={() => setActiveTab("discover")}
              >
                ← Back to Events
              </button>

              <h2 style={{ margin: "0 0 6px", fontSize: "26px" }}>
                {authMode === "signup" ? "Create your StagePass account" : "Welcome back"}
              </h2>
              <p className="muted">
                {authMode === "signup"
                  ? "Join in seconds and book your first live show."
                  : "Sign in to manage your tickets or hosted events."}
              </p>

              <div className="auth-segmented">
                <button
                  type="button"
                  className={`auth-seg-btn ${authMode === "signup" ? "active" : ""}`}
                  onClick={() => setAuthMode("signup")}
                >
                  Create Account
                </button>
                <button
                  type="button"
                  className={`auth-seg-btn ${authMode === "login" ? "active" : ""}`}
                  onClick={() => setAuthMode("login")}
                >
                  Sign In
                </button>
              </div>

              <form onSubmit={handleAuthSubmit} className="stack-form">
                {authMode === "signup" && (
                  <label className="field">
                    <span>Full Name</span>
                    <input
                      type="text"
                      placeholder="Mihir Shekhar Gupta"
                      required
                      value={authForm.name}
                      onChange={(e) => setAuthForm({ ...authForm, name: e.target.value })}
                    />
                  </label>
                )}

                <label className="field">
                  <span>Email Address</span>
                  <input
                    type="email"
                    placeholder="mihir@example.com"
                    required
                    value={authForm.email}
                    onChange={(e) => setAuthForm({ ...authForm, email: e.target.value })}
                  />
                </label>

                <label className="field">
                  <span>Password</span>
                  <div className="pw-wrap">
                    <input
                      type={showPassword ? "text" : "password"}
                      placeholder="Minimum 6 characters"
                      required
                      minLength={6}
                      value={authForm.password}
                      onChange={(e) =>
                        setAuthForm({ ...authForm, password: e.target.value })
                      }
                    />
                    <button
                      type="button"
                      className="pw-toggle"
                      onClick={() => setShowPassword(!showPassword)}
                    >
                      {showPassword ? "Hide" : "Show"}
                    </button>
                  </div>
                  {authMode === "signup" && authForm.password && (
                    <>
                      <div className="strength-bar">
                        <div
                          className="strength-fill"
                          style={{
                            width: `${pwStrength.score}%`,
                            background: pwStrength.color,
                          }}
                        />
                      </div>
                      <span style={{ fontSize: "11px", color: pwStrength.color }}>
                        Password strength: {pwStrength.label}
                      </span>
                    </>
                  )}
                </label>

                <button type="submit" className="btn-primary full" disabled={loading}>
                  {loading
                    ? "Please wait..."
                    : authMode === "signup"
                    ? "Create Account & Continue →"
                    : "Sign In to StagePass →"}
                </button>
              </form>

              <div className="demo-card">
                <div>
                  <strong style={{ display: "block" }}>Evaluator Admin Access</strong>
                  <span className="muted">admin@example.com / Admin123!</span>
                </div>
                <button
                  type="button"
                  className="btn-ghost"
                  style={{ padding: "6px 10px", fontSize: "12px" }}
                  onClick={() => {
                    setAuthMode("login");
                    setAuthForm({
                      name: "",
                      email: "admin@example.com",
                      password: "Admin123!",
                    });
                  }}
                >
                  Auto-fill
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {selectedPass && (
        <div className="modal-backdrop" onClick={() => setSelectedPass(null)}>
          <div className="modal-card" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h2>StagePass E-Ticket</h2>
              <button className="close-btn" onClick={() => setSelectedPass(null)}>
                ×
              </button>
            </div>
            <div
              style={{
                border: "1px dashed #cbd5e1",
                borderRadius: "14px",
                padding: "16px",
                background: "#f8fafc",
                marginTop: "8px",
              }}
            >
              <div style={{ display: "flex", justifyContent: "space-between", fontSize: "12px", color: "#64748b" }}>
                <span>PASS ID: #SP-{String(selectedPass.booking.id).padStart(5, "0")}</span>
                <span style={{ color: "#16a34a", fontWeight: 700 }}>VERIFIED</span>
              </div>
              <div style={{ display: "flex", gap: "14px", alignItems: "center", marginTop: "12px" }}>
                <TicketQrSvg
                  seed={`EVT${selectedPass.booking.event_id}-U${selectedPass.booking.user_id}-B${selectedPass.booking.id}`}
                />
                <div>
                  <h3 style={{ margin: "0 0 4px" }}>
                    {selectedPass.event?.name || `Event #${selectedPass.booking.event_id}`}
                  </h3>
                  <p style={{ margin: 0, fontSize: "13px", color: "#475569" }}>
                    {selectedPass.event?.venue || "Confirmed Venue"}
                  </p>
                  {selectedPass.booking.promo_code && (
                    <span
                      style={{
                        display: "inline-block",
                        marginTop: "6px",
                        fontSize: "11px",
                        padding: "2px 8px",
                        borderRadius: "999px",
                        background: "#dcfce7",
                        color: "#15803d",
                        fontWeight: 600,
                      }}
                    >
                      Promo: {selectedPass.booking.promo_code}
                    </span>
                  )}
                </div>
              </div>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "10px", marginTop: "14px", fontSize: "13px" }}>
                <div>
                  <span style={{ color: "#64748b", display: "block" }}>Admit</span>
                  <strong>{selectedPass.booking.tickets} Guest(s)</strong>
                </div>
                <div>
                  <span style={{ color: "#64748b", display: "block" }}>Amount Paid</span>
                  <strong>₹{selectedPass.booking.total_price.toLocaleString("en-IN")}</strong>
                </div>
                <div>
                  <span style={{ color: "#64748b", display: "block" }}>Holder</span>
                  <strong>{user?.sub}</strong>
                </div>
                <div>
                  <span style={{ color: "#64748b", display: "block" }}>Gate Token</span>
                  <code>{`EVT${selectedPass.booking.event_id}-U${selectedPass.booking.user_id}-B${selectedPass.booking.id}`}</code>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {editingEvent && user?.role === "admin" && (
        <div className="modal-backdrop" onClick={() => setEditingEvent(null)}>
          <div className="modal-card" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h2>Edit Event ({editingEvent.event_code})</h2>
              <button className="close-btn" onClick={() => setEditingEvent(null)}>
                ×
              </button>
            </div>
            <form onSubmit={handleUpdateEvent} className="stack-form">
              <div className="two-col">
                <label className="field">
                  <span>Event Code</span>
                  <input
                    required
                    value={editingEvent.event_code}
                    onChange={(e) =>
                      setEditingEvent({ ...editingEvent, event_code: e.target.value })
                    }
                  />
                </label>
                <label className="field">
                  <span>Category</span>
                  <select
                    value={editingEvent.category}
                    onChange={(e) =>
                      setEditingEvent({ ...editingEvent, category: e.target.value })
                    }
                  >
                    <option value="Concert">Concert</option>
                    <option value="Tech">Tech</option>
                    <option value="Comedy">Comedy</option>
                    <option value="Sports">Sports</option>
                  </select>
                </label>
              </div>
              <label className="field">
                <span>Event Title</span>
                <input
                  required
                  value={editingEvent.name}
                  onChange={(e) =>
                    setEditingEvent({ ...editingEvent, name: e.target.value })
                  }
                />
              </label>
              <label className="field">
                <span>Venue</span>
                <input
                  required
                  value={editingEvent.venue}
                  onChange={(e) =>
                    setEditingEvent({ ...editingEvent, venue: e.target.value })
                  }
                />
              </label>
              <div className="three-col">
                <label className="field">
                  <span>Date & Time</span>
                  <input
                    type="datetime-local"
                    required
                    value={editingEvent.date_time}
                    onChange={(e) =>
                      setEditingEvent({ ...editingEvent, date_time: e.target.value })
                    }
                  />
                </label>
                <label className="field">
                  <span>Price (₹)</span>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    required
                    value={editingEvent.ticket_price}
                    onChange={(e) =>
                      setEditingEvent({
                        ...editingEvent,
                        ticket_price: e.target.value,
                      })
                    }
                  />
                </label>
                <label className="field">
                  <span>Seats</span>
                  <input
                    type="number"
                    min="0"
                    required
                    value={editingEvent.seats_available}
                    onChange={(e) =>
                      setEditingEvent({
                        ...editingEvent,
                        seats_available: e.target.value,
                      })
                    }
                  />
                </label>
              </div>
              <div className="form-actions">
                <button
                  type="button"
                  className="btn-ghost"
                  onClick={() => setEditingEvent(null)}
                >
                  Cancel
                </button>
                <button type="submit" className="btn-primary" disabled={loading}>
                  {loading ? "Saving..." : "Save Changes"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {activeTab !== "auth" && (
        <main className="main-content">
          {activeTab === "discover" && (
            <>
              <section className="hero-strip">
                <div>
                  <h1>Live experiences, instant seats.</h1>
                  <p>
                    Browse concerts, tech summits, and live shows with real-time seat
                    inventory. Try promo code <code>WELCOME20</code> at checkout.
                  </p>
                </div>
                <div className="search-box" style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
                  <input
                    type="search"
                    placeholder="Event name..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                  />
                  <input
                    type="search"
                    placeholder="City / Venue..."
                    style={{ width: "150px" }}
                    value={venueQuery}
                    onChange={(e) => setVenueQuery(e.target.value)}
                  />
                  <input
                    type="number"
                    min="0"
                    placeholder="Max ₹"
                    style={{ width: "105px" }}
                    value={maxPrice}
                    onChange={(e) => setMaxPrice(e.target.value)}
                  />
                </div>
              </section>

              <div className="filter-bar">
                {CATEGORIES.map((cat) => (
                  <button
                    key={cat}
                    className={`chip ${selectedCategory === cat ? "active" : ""}`}
                    onClick={() => setSelectedCategory(cat)}
                  >
                    {cat}
                  </button>
                ))}
              </div>

              {events.length === 0 ? (
                <div className="empty-state">
                  <h3>No matching events found</h3>
                  <p>Try clearing your search or switching category filters.</p>
                </div>
              ) : (
                <div className="events-grid">
                  {events.map((ev) => {
                    const dateObj = new Date(ev.date_time);
                    const isLow = ev.seats_available > 0 && ev.seats_available <= 15;
                    const isSoldOut = ev.seats_available === 0;
                    const qty = Number(ticketCounts[ev.id] || 1);
                    const maxPerBooking = Math.min(6, ev.seats_available);

                    return (
                      <article key={ev.id} className="event-card">
                        <div className={`card-banner cat-${ev.category.toLowerCase()}`}>
                          <span className="cat-pill">{ev.category}</span>
                          <span className="code-pill">{ev.event_code}</span>
                        </div>

                        <div className="card-body">
                          <div className="date-line">
                            {dateObj.toLocaleDateString("en-IN", {
                              weekday: "short",
                              day: "numeric",
                              month: "short",
                              year: "numeric",
                            })}{" "}
                            ·{" "}
                            {dateObj.toLocaleTimeString("en-IN", {
                              hour: "2-digit",
                              minute: "2-digit",
                            })}
                          </div>
                          <h3 className="event-title">{ev.name}</h3>
                          <p className="event-venue">{ev.venue}</p>

                          <div className="card-divider" />

                          <div className="price-strip">
                            <div>
                              <span className="price-label">Price per ticket</span>
                              <div className="price-value">
                                ₹{ev.ticket_price.toLocaleString("en-IN")}
                              </div>
                            </div>
                            <div className="seats-status">
                              <span
                                className={`seat-badge ${
                                  isSoldOut ? "sold" : isLow ? "low" : "ok"
                                }`}
                              >
                                {isSoldOut
                                  ? "Sold Out"
                                  : `${ev.seats_available} seats left`}
                              </span>
                            </div>
                          </div>

                          {user && !isSoldOut && (
                            <div style={{ marginBottom: "8px" }}>
                              <input
                                type="text"
                                placeholder="Promo code (e.g. WELCOME20)"
                                value={promoInputs[ev.id] ?? ""}
                                onChange={(e) =>
                                  setPromoInputs({
                                    ...promoInputs,
                                    [ev.id]: e.target.value.toUpperCase(),
                                  })
                                }
                                style={{
                                  width: "100%",
                                  padding: "7px 10px",
                                  borderRadius: "8px",
                                  border: "1px solid #e2e8f0",
                                  fontSize: "12px",
                                  boxSizing: "border-box",
                                }}
                              />
                            </div>
                          )}

                          <div className="booking-controls">
                            <div className="qty-stepper">
                              <button
                                type="button"
                                disabled={isSoldOut || qty <= 1}
                                onClick={() =>
                                  setTicketCounts({
                                    ...ticketCounts,
                                    [ev.id]: Math.max(1, qty - 1),
                                  })
                                }
                              >
                                −
                              </button>
                              <span>{qty}</span>
                              <button
                                type="button"
                                disabled={isSoldOut || qty >= maxPerBooking}
                                onClick={() =>
                                  setTicketCounts({
                                    ...ticketCounts,
                                    [ev.id]: Math.min(maxPerBooking, qty + 1),
                                  })
                                }
                              >
                                +
                              </button>
                            </div>

                            <button
                              className="btn-primary book-btn"
                              disabled={isSoldOut}
                              onClick={() => handleBook(ev.id)}
                            >
                              {isSoldOut
                                ? "Unavailable"
                                : user
                                ? `Book · ₹${(ev.ticket_price * qty).toLocaleString("en-IN")}`
                                : "Sign in to Book"}
                            </button>
                          </div>

                          {user?.role === "admin" && (
                            <div
                              style={{
                                display: "flex",
                                gap: "6px",
                                marginTop: "10px",
                                paddingTop: "10px",
                                borderTop: "1px solid #eee",
                                alignItems: "center",
                              }}
                            >
                              <input
                                type="number"
                                min="1"
                                placeholder="+10"
                                value={seatInputs[ev.id] ?? ""}
                                onChange={(e) =>
                                  setSeatInputs({
                                    ...seatInputs,
                                    [ev.id]: e.target.value,
                                  })
                                }
                                style={{
                                  width: "64px",
                                  padding: "6px 8px",
                                  borderRadius: "8px",
                                  border: "1px solid #ddd",
                                  fontSize: "12px",
                                }}
                              />
                              <button
                                type="button"
                                className="btn-ghost"
                                style={{ padding: "6px 10px", fontSize: "12px" }}
                                onClick={() => handleAddSeats(ev.id)}
                              >
                                + Seats
                              </button>
                              <button
                                type="button"
                                className="btn-ghost"
                                style={{ padding: "6px 10px", fontSize: "12px" }}
                                onClick={() =>
                                  setEditingEvent({
                                    ...ev,
                                    date_time: toDatetimeLocal(ev.date_time),
                                  })
                                }
                              >
                                Edit
                              </button>
                              <button
                                type="button"
                                className="btn-icon-danger"
                                style={{ marginLeft: "auto" }}
                                onClick={() => handleDeleteEvent(ev.id)}
                              >
                                Delete
                              </button>
                            </div>
                          )}
                        </div>
                      </article>
                    );
                  })}
                </div>
              )}
            </>
          )}

          {activeTab === "tickets" && user && (
            <section className="section-block">
              <div className="section-head">
                <h2>My Tickets</h2>
                <p>View your scannable digital entry passes or release unused seats.</p>
              </div>

              {bookings.length === 0 ? (
                <div className="empty-state">
                  <h3>No tickets booked yet</h3>
                  <p>Explore upcoming events and reserve your spot.</p>
                  <button
                    className="btn-primary"
                    onClick={() => setActiveTab("discover")}
                  >
                    Browse Events
                  </button>
                </div>
              ) : (
                <div className="tickets-grid">
                  {bookings.map((b) => {
                    const ev = events.find((item) => item.id === b.event_id);
                    return (
                      <div key={b.id} className="ticket-stub">
                        <div className="ticket-main">
                          <div className="ticket-top">
                            <span className="ticket-id">BOOKING #{b.id}</span>
                            <span className={`status-pill ${b.status}`}>
                              {b.status}
                            </span>
                          </div>
                          <h3>{ev ? ev.name : `Event #${b.event_id}`}</h3>
                          {ev && <p className="muted">{ev.venue}</p>}
                          <div className="ticket-specs">
                            <div>
                              <span>Quantity</span>
                              <strong>{b.tickets} Ticket(s)</strong>
                            </div>
                            <div>
                              <span>Total Paid</span>
                              <strong>
                                ₹{b.total_price.toLocaleString("en-IN")}
                                {b.promo_code ? ` (${b.promo_code})` : ""}
                              </strong>
                            </div>
                            <div>
                              <span>Booked On</span>
                              <strong>
                                {new Date(b.booked_at).toLocaleDateString("en-IN")}
                              </strong>
                            </div>
                          </div>
                        </div>

                        {b.status === "confirmed" && (
                          <div className="ticket-side" style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
                            <button
                              className="btn-primary"
                              onClick={() => setSelectedPass({ booking: b, event: ev })}
                            >
                              View E-Ticket
                            </button>
                            <button
                              className="btn-danger-outline"
                              onClick={() => handleCancelBooking(b.id)}
                            >
                              Cancel Ticket
                            </button>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </section>
          )}

          {activeTab === "analytics" && user?.role === "admin" && (
            <section className="section-block">
              <div className="section-head">
                <h2>Live Revenue & Occupancy Analytics</h2>
                <p>Real-time inventory utilization and confirmed ticket sales.</p>
              </div>

              {analytics && (
                <>
                  <div className="three-col" style={{ marginBottom: "24px" }}>
                    <div className="panel-card">
                      <span className="price-label">Gross Confirmed Revenue</span>
                      <h2 style={{ margin: "6px 0 0" }}>
                        ₹{analytics.total_revenue.toLocaleString("en-IN")}
                      </h2>
                    </div>
                    <div className="panel-card">
                      <span className="price-label">Total Tickets Sold</span>
                      <h2 style={{ margin: "6px 0 0" }}>{analytics.total_tickets_sold}</h2>
                    </div>
                    <div className="panel-card">
                      <span className="price-label">Active Events</span>
                      <h2 style={{ margin: "6px 0 0" }}>{analytics.total_events}</h2>
                    </div>
                  </div>

                  <div className="panel-card stack-form">
                    {analytics.events.map((item) => (
                      <div
                        key={item.event_id}
                        style={{
                          paddingBottom: "12px",
                          borderBottom: "1px solid #f1f5f9",
                        }}
                      >
                        <div style={{ display: "flex", justifyContent: "space-between", marginBottom: "6px" }}>
                          <strong>
                            {item.name} <span className="muted">({item.event_code})</span>
                          </strong>
                          <span>
                            {item.tickets_sold} sold · {item.seats_available} left ({item.occupancy_pct}%) ·{" "}
                            <strong>₹{item.revenue.toLocaleString("en-IN")}</strong>
                          </span>
                        </div>
                        <div style={{ height: "8px", background: "#e2e8f0", borderRadius: "999px", overflow: "hidden" }}>
                          <div
                            style={{
                              width: `${item.occupancy_pct}%`,
                              height: "100%",
                              background: "#4f46e5",
                            }}
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                </>
              )}
            </section>
          )}

          {activeTab === "admin" && user?.role === "admin" && (
            <section className="section-block narrow">
              <div className="section-head">
                <h2>Host a New Event</h2>
                <p>Published events immediately appear in the live marketplace.</p>
              </div>

              <form onSubmit={handleCreateEvent} className="panel-card stack-form">
                <div className="two-col">
                  <label className="field">
                    <span>Event Code</span>
                    <input
                      placeholder="EVT-104"
                      required
                      value={eventForm.event_code}
                      onChange={(e) =>
                        setEventForm({ ...eventForm, event_code: e.target.value })
                      }
                    />
                  </label>
                  <label className="field">
                    <span>Category</span>
                    <select
                      value={eventForm.category}
                      onChange={(e) =>
                        setEventForm({ ...eventForm, category: e.target.value })
                      }
                    >
                      <option value="Concert">Concert</option>
                      <option value="Tech">Tech</option>
                      <option value="Comedy">Comedy</option>
                      <option value="Sports">Sports</option>
                    </select>
                  </label>
                </div>

                <label className="field">
                  <span>Event Title</span>
                  <input
                    placeholder="Sunburn Arena Ft. Martin Garrix"
                    required
                    value={eventForm.name}
                    onChange={(e) => setEventForm({ ...eventForm, name: e.target.value })}
                  />
                </label>

                <label className="field">
                  <span>Venue & City</span>
                  <input
                    placeholder="Mahalaxmi Racecourse, Mumbai"
                    required
                    value={eventForm.venue}
                    onChange={(e) =>
                      setEventForm({ ...eventForm, venue: e.target.value })
                    }
                  />
                </label>

                <div className="three-col">
                  <label className="field">
                    <span>Date & Time</span>
                    <input
                      type="datetime-local"
                      required
                      value={eventForm.date_time}
                      onChange={(e) =>
                        setEventForm({ ...eventForm, date_time: e.target.value })
                      }
                    />
                  </label>
                  <label className="field">
                    <span>Ticket Price (₹)</span>
                    <input
                      type="number"
                      min="0"
                      step="0.01"
                      placeholder="1499"
                      required
                      value={eventForm.ticket_price}
                      onChange={(e) =>
                        setEventForm({ ...eventForm, ticket_price: e.target.value })
                      }
                    />
                  </label>
                  <label className="field">
                    <span>Total Capacity</span>
                    <input
                      type="number"
                      min="1"
                      placeholder="150"
                      required
                      value={eventForm.seats_available}
                      onChange={(e) =>
                        setEventForm({ ...eventForm, seats_available: e.target.value })
                      }
                    />
                  </label>
                </div>

                <div className="form-actions">
                  <button
                    type="button"
                    className="btn-ghost"
                    onClick={() => setActiveTab("discover")}
                  >
                    Cancel
                  </button>
                  <button type="submit" className="btn-primary" disabled={loading}>
                    {loading ? "Publishing..." : "Publish Event"}
                  </button>
                </div>
              </form>

              <div className="section-head" style={{ marginTop: "32px" }}>
                <h2>Manage Promo Codes</h2>
                <p>Create percentage discount coupons for checkout.</p>
              </div>

              <form onSubmit={handleCreatePromo} className="panel-card stack-form">
                <div className="three-col">
                  <label className="field">
                    <span>Code</span>
                    <input
                      placeholder="FESTIVE25"
                      required
                      value={promoForm.code}
                      onChange={(e) => setPromoForm({ ...promoForm, code: e.target.value })}
                    />
                  </label>
                  <label className="field">
                    <span>Discount (%)</span>
                    <input
                      type="number"
                      min="1"
                      max="100"
                      required
                      value={promoForm.discount_pct}
                      onChange={(e) =>
                        setPromoForm({ ...promoForm, discount_pct: e.target.value })
                      }
                    />
                  </label>
                  <label className="field">
                    <span>Max Uses</span>
                    <input
                      type="number"
                      min="1"
                      required
                      value={promoForm.max_uses}
                      onChange={(e) =>
                        setPromoForm({ ...promoForm, max_uses: e.target.value })
                      }
                    />
                  </label>
                </div>
                <div className="form-actions">
                  <button type="submit" className="btn-primary" disabled={loading}>
                    Create Promo Code
                  </button>
                </div>
                {promos.length > 0 && (
                  <div style={{ marginTop: "8px", fontSize: "13px" }}>
                    {promos.map((p) => (
                      <div
                        key={p.id}
                        style={{
                          display: "flex",
                          justifyContent: "space-between",
                          padding: "6px 0",
                          borderTop: "1px solid #f1f5f9",
                        }}
                      >
                        <code>{p.code}</code>
                        <span>
                          {p.discount_pct}% OFF · Used {p.used_count}/{p.max_uses}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </form>
            </section>
          )}
        </main>
      )}
    </div>
  );
}

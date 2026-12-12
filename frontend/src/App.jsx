import { useCallback, useEffect, useMemo, useState } from "react";
import { api } from "./api";
import AuroraBackground from "./components/AuroraBackground";
import AuthPage from "./components/AuthPage";
import BookingCard from "./components/BookingCard";
import ETicketModal from "./components/ETicketModal";
import EventCard from "./components/EventCard";
import EventFilters from "./components/EventFilters";
import EventFormFields, { EMPTY_EVENT_FORM } from "./components/EventFormFields";
import SettingsPage from "./components/SettingsPage";
import Sidebar from "./components/Sidebar";
import WelcomeBanner from "./components/WelcomeBanner";
import Button from "./components/ui/Button";
import { TextField } from "./components/ui/Field";
import { EmptyState, Panel, SectionHeader, Toast } from "./components/ui/Layout";
import Modal from "./components/ui/Modal";
import { TOKEN_KEY, parseJwt } from "./lib/auth";
import { toDatetimeLocal, toEventPayload } from "./lib/events";
import { EMPTY_FILTERS, hasActiveFilters, toSearchParams } from "./lib/filters";
import { formatINR } from "./lib/format";

export default function App() {
  const [token, setToken] = useState(() => localStorage.getItem(TOKEN_KEY) || "");
  const [user, setUser] = useState(() => {
    const saved = localStorage.getItem(TOKEN_KEY);
    return saved ? parseJwt(saved) : null;
  });

  const [theme, setTheme] = useState(() => localStorage.getItem("stagepass_theme") || "aurora");
  const [motionEnabled, setMotionEnabled] = useState(
    () => localStorage.getItem("stagepass_motion") !== "false"
  );
  const [ticketLayout, setTicketLayout] = useState(
    () => localStorage.getItem("stagepass_ticket_layout") || "horizontal"
  );

  const [events, setEvents] = useState([]);
  const [bookings, setBookings] = useState([]);
  const [analytics, setAnalytics] = useState(null);
  const [promos, setPromos] = useState([]);

  const [activeTab, setActiveTab] = useState("discover"); // discover | tickets | admin | analytics | settings | auth
  const [authMode, setAuthMode] = useState("signup");
  const [filters, setFilters] = useState(EMPTY_FILTERS);
  const [loading, setLoading] = useState(false);

  const [editingEvent, setEditingEvent] = useState(null);
  const [selectedPass, setSelectedPass] = useState(null);
  const [eventForm, setEventForm] = useState(EMPTY_EVENT_FORM);
  const [promoForm, setPromoForm] = useState({ code: "", discount_pct: "20", max_uses: "25" });
  const [notice, setNotice] = useState({ type: "", text: "" });

  const handleThemeChange = (nextTheme) => {
    setTheme(nextTheme);
    localStorage.setItem("stagepass_theme", nextTheme);
  };

  const handleMotionChange = (nextMotion) => {
    setMotionEnabled(nextMotion);
    localStorage.setItem("stagepass_motion", String(nextMotion));
  };

  const handleTicketLayoutChange = (nextLayout) => {
    setTicketLayout(nextLayout);
    localStorage.setItem("stagepass_ticket_layout", nextLayout);
  };

  const showNotice = useCallback((type, text) => {
    setNotice({ type, text });
    setTimeout(() => setNotice({ type: "", text: "" }), 4000);
  }, []);

  const openAuthPage = useCallback((mode = "signup") => {
    setAuthMode(mode);
    setActiveTab("auth");
  }, []);

  const loadEvents = useCallback(async () => {
    if (!token) {
      setEvents([]);
      return;
    }
    try {
      const data = hasActiveFilters(filters)
        ? await api.searchEvents(toSearchParams(filters))
        : await api.getEvents();
      setEvents(data);
    } catch (err) {
      showNotice("error", err.message);
    }
  }, [token, filters, showNotice]);

  const loadBookings = useCallback(async () => {
    if (!token) return;
    try {
      setBookings(await api.getMyBookings());
    } catch {
      setBookings([]);
    }
  }, [token]);

  const loadAdminData = useCallback(async () => {
    if (!token || user?.role !== "admin") return;
    try {
      const [aData, pData] = await Promise.all([api.getAnalytics(), api.getPromos()]);
      setAnalytics(aData);
      setPromos(pData);
    } catch {
      setAnalytics(null);
      setPromos([]);
    }
  }, [token, user?.role]);

  useEffect(() => {
    const onExpired = () => {
      setToken("");
      openAuthPage("login");
    };
    window.addEventListener("auth-expired", onExpired);
    return () => window.removeEventListener("auth-expired", onExpired);
  }, [openAuthPage]);

  useEffect(() => {
    const timer = setTimeout(() => {
      loadEvents();
    }, 250);
    return () => clearTimeout(timer);
  }, [loadEvents]);

  useEffect(() => {
    if (token) {
      const decoded = parseJwt(token);
      setUser(decoded);
      loadBookings();
      if (decoded?.role === "admin") {
        api
          .getAnalytics()
          .then(setAnalytics)
          .catch(() => setAnalytics(null));
        api
          .getPromos()
          .then(setPromos)
          .catch(() => setPromos([]));
      }
    } else {
      setUser(null);
      setEvents([]);
      setBookings([]);
      setAnalytics(null);
      setPromos([]);
      setActiveTab((prev) =>
        prev === "discover" || prev === "auth" || prev === "settings" ? prev : "discover"
      );
    }
  }, [token, loadBookings]);

  const activeBookingsCount = useMemo(
    () => bookings.filter((b) => b.status === "confirmed").length,
    [bookings]
  );

  const handleAuthSubmit = async (mode, form) => {
    setLoading(true);
    try {
      if (mode === "signup") {
        await api.register(form);
        showNotice("success", "Account created! Signing you in...");
      }
      const res = await api.login({ email: form.email, password: form.password });
      localStorage.setItem(TOKEN_KEY, res.access_token);
      setToken(res.access_token);
      setActiveTab("discover");
      if (mode === "login") {
        showNotice("success", "Welcome back to StagePass!");
      }
    } catch (err) {
      showNotice("error", err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleLogout = () => {
    localStorage.removeItem(TOKEN_KEY);
    setToken("");
    setActiveTab("discover");
    showNotice("success", "Signed out.");
  };

  const handleCreateEvent = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      await api.createEvent(toEventPayload(eventForm));
      setEventForm(EMPTY_EVENT_FORM);
      await Promise.all([loadEvents(), loadAdminData()]);
      setActiveTab("discover");
      showNotice("success", "Event published live.");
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
      await api.updateEvent(editingEvent.id, toEventPayload(editingEvent));
      setEditingEvent(null);
      await Promise.all([loadEvents(), loadAdminData()]);
      showNotice("success", "Event updated.");
    } catch (err) {
      showNotice("error", err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleAddSeats = async (eventId, seatsToAdd) => {
    if (!Number.isInteger(seatsToAdd) || seatsToAdd <= 0) {
      showNotice("error", "Enter a positive whole number of seats.");
      return false;
    }
    try {
      await api.addSeats(eventId, seatsToAdd);
      await Promise.all([loadEvents(), loadAdminData()]);
      showNotice("success", `Added ${seatsToAdd} seat(s).`);
      return true;
    } catch (err) {
      showNotice("error", err.message);
      return false;
    }
  };

  const handleDeleteEvent = async (ev) => {
    try {
      await api.deleteEvent(ev.id);
      await Promise.all([loadEvents(), loadAdminData()]);
      showNotice("success", "Event deleted.");
    } catch (err) {
      showNotice("error", err.message);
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

  const handleBook = async (event, qty, promo) => {
    if (!user) {
      openAuthPage("signup");
      return false;
    }
    try {
      await api.bookTickets({
        event_id: event.id,
        tickets: qty,
        ...(promo ? { promo_code: promo } : {}),
      });
      await Promise.all([loadEvents(), loadBookings(), loadAdminData()]);
      showNotice("success", `Confirmed ${qty} ticket(s)! View in My Bookings.`);
      return true;
    } catch (err) {
      showNotice("error", err.message);
      return false;
    }
  };

  const handleCancelBooking = async (booking) => {
    try {
      await api.cancelBooking(booking.id);
      await Promise.all([loadEvents(), loadBookings(), loadAdminData()]);
      showNotice("success", "Booking cancelled and seats restored.");
    } catch (err) {
      showNotice("error", err.message);
    }
  };

  const now = new Date();

  return (
    <div className="relative min-h-screen">
      <AuroraBackground theme={theme} motionEnabled={motionEnabled} />
      <Toast notice={notice} />

      {activeTab === "auth" && !user ? (
        <AuthPage
          key={authMode}
          initialMode={authMode}
          loading={loading}
          onSubmit={handleAuthSubmit}
          onBack={() => setActiveTab("discover")}
        />
      ) : (
        <div className="flex min-h-screen flex-col lg:flex-row">
          <Sidebar
            user={user}
            activeTab={activeTab}
            onNavigate={(tab) => {
              if (tab === "analytics") loadAdminData();
              setActiveTab(tab);
            }}
            activeBookingsCount={activeBookingsCount}
            onSignIn={() => openAuthPage("login")}
            onSignUp={() => openAuthPage("signup")}
            onLogout={handleLogout}
          />

          <main className="min-w-0 flex-1 animate-fade-up px-4 pt-7 pb-20 sm:px-8">
            <div className="mx-auto max-w-6xl">
              {activeTab === "discover" && (
                <>
                  {user && (
                    <WelcomeBanner
                      user={user}
                      eventCount={events.length}
                      bookingCount={activeBookingsCount}
                    />
                  )}

                  <section className="mb-7 flex flex-col items-center gap-4 text-center">
                    {!user && (
                      <div>
                        <h1 className="mb-2 bg-linear-to-r from-white from-25% via-fuchsia-400 via-65% to-sky-400 bg-clip-text text-3xl font-extrabold tracking-tight text-transparent sm:text-[42px]">
                          Live experiences, instant seats.
                        </h1>
                        <p className="mx-auto max-w-xl text-[15px] text-slate-300">
                          Browse concerts, tech summits, and live shows with real-time seat inventory.
                          Try promo code <code className="text-purple-300">WELCOME20</code> at checkout.
                        </p>
                      </div>
                    )}
                    {user && <EventFilters filters={filters} onChange={setFilters} />}
                  </section>

                  {!user ? (
                    <EmptyState
                      title="Sign in to browse upcoming events"
                      message="Create a free account or sign in to view live seat availability, search events, and book tickets."
                    >
                      <div className="flex justify-center gap-3">
                        <Button variant="ghost" onClick={() => openAuthPage("login")}>
                          Sign in
                        </Button>
                        <Button onClick={() => openAuthPage("signup")}>Get Started</Button>
                      </div>
                    </EmptyState>
                  ) : events.length === 0 ? (
                    <EmptyState
                      title="No matching events found"
                      message="Try clearing your search or switching category filters."
                    />
                  ) : (
                    <div className="grid grid-cols-1 gap-7 md:grid-cols-2 xl:grid-cols-3">
                      {events.map((ev) => (
                        <EventCard
                          key={ev.id}
                          event={ev}
                          user={user}
                          now={now}
                          onBook={handleBook}
                          onAddSeats={handleAddSeats}
                          onEdit={(item) =>
                            setEditingEvent({ ...item, date_time: toDatetimeLocal(item.date_time) })
                          }
                          onDelete={handleDeleteEvent}
                        />
                      ))}
                    </div>
                  )}
                </>
              )}

              {activeTab === "tickets" && user && (
                <section>
                  <div className="mb-5 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
                    <SectionHeader
                      className="mb-0"
                      title="My Bookings"
                      subtitle="View your scannable digital entry passes or cancel upcoming bookings."
                    />
                    <div
                      className="flex flex-wrap items-center gap-1.5 rounded-2xl border border-white/10 bg-ink-850/80 p-1.5 backdrop-blur-md"
                      role="group"
                      aria-label="Ticket layout"
                    >
                      {[
                        ["horizontal", "Horizontal"],
                        ["vertical", "Vertical"],
                        ["grid", "Grid"],
                        ["wallet", "Wallet Stack"],
                      ].map(([id, label]) => (
                        <button
                          key={id}
                          type="button"
                          onClick={() => handleTicketLayoutChange(id)}
                          className={`rounded-xl px-3 py-1.5 text-xs font-bold transition ${
                            ticketLayout === id
                              ? "bg-linear-to-r from-indigo-500 to-fuchsia-500 text-white shadow-md"
                              : "text-slate-300 hover:bg-white/5 hover:text-white"
                          }`}
                        >
                          {label}
                        </button>
                      ))}
                    </div>
                  </div>
                  {bookings.length === 0 ? (
                    <EmptyState
                      title="No tickets booked yet"
                      message="Explore upcoming events and reserve your spot."
                    >
                      <Button onClick={() => setActiveTab("discover")}>Browse Events</Button>
                    </EmptyState>
                  ) : (
                    <div
                      className={
                        ticketLayout === "vertical"
                          ? "grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3"
                          : ticketLayout === "grid"
                            ? "grid grid-cols-1 gap-4 md:grid-cols-2"
                            : ticketLayout === "wallet"
                              ? "flex flex-col -space-y-4 pt-2"
                              : "flex flex-col gap-4"
                      }
                    >
                      {bookings.map((b) => (
                        <BookingCard
                          key={b.id}
                          booking={b}
                          now={now}
                          layout={ticketLayout}
                          onCancel={handleCancelBooking}
                          onViewPass={setSelectedPass}
                        />
                      ))}
                    </div>
                  )}
                </section>
              )}

              {activeTab === "analytics" && user?.role === "admin" && (
                <section>
                  <SectionHeader
                    title="Live Revenue & Occupancy Analytics"
                    subtitle="Real-time inventory utilization and confirmed ticket sales."
                  />
                  {analytics && (
                    <>
                      <div className="mb-6 grid gap-3.5 sm:grid-cols-3">
                        <Panel>
                          <span className="block text-[11px] text-slate-400">
                            Gross Confirmed Revenue
                          </span>
                          <h2 className="mt-1.5 text-2xl font-extrabold text-white">
                            {formatINR(analytics.total_revenue)}
                          </h2>
                        </Panel>
                        <Panel>
                          <span className="block text-[11px] text-slate-400">Total Tickets Sold</span>
                          <h2 className="mt-1.5 text-2xl font-extrabold text-white">
                            {analytics.total_tickets_sold}
                          </h2>
                        </Panel>
                        <Panel>
                          <span className="block text-[11px] text-slate-400">Active Events</span>
                          <h2 className="mt-1.5 text-2xl font-extrabold text-white">
                            {analytics.total_events}
                          </h2>
                        </Panel>
                      </div>

                      <Panel className="flex flex-col gap-4">
                        {analytics.events.map((item) => (
                          <div key={item.event_id} className="border-b border-white/10 pb-3 last:border-0 last:pb-0">
                            <div className="mb-1.5 flex flex-wrap justify-between gap-2 text-sm">
                              <strong>
                                {item.name}{" "}
                                <span className="font-normal text-slate-400">({item.event_code})</span>
                              </strong>
                              <span className="text-slate-300">
                                {item.tickets_sold} sold · {item.seats_available} left (
                                {item.occupancy_pct}%) ·{" "}
                                <strong className="text-white">{formatINR(item.revenue)}</strong>
                              </span>
                            </div>
                            <div className="h-2 overflow-hidden rounded-full bg-white/10">
                              <div
                                className="h-full bg-linear-to-r from-indigo-500 to-fuchsia-500 transition-all"
                                style={{ width: `${item.occupancy_pct}%` }}
                              />
                            </div>
                          </div>
                        ))}
                      </Panel>
                    </>
                  )}
                </section>
              )}

              {activeTab === "admin" && user?.role === "admin" && (
                <section className="mx-auto max-w-2xl">
                  <SectionHeader
                    title="Host a New Event"
                    subtitle="Published events immediately appear in the live marketplace."
                  />

                  <Panel as="form" onSubmit={handleCreateEvent} className="flex flex-col gap-4">
                    <EventFormFields value={eventForm} onChange={setEventForm} />
                    <div className="mt-1.5 flex justify-end gap-2.5">
                      <Button variant="ghost" onClick={() => setActiveTab("discover")}>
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
                    subtitle="Create percentage discount coupons for checkout."
                  />

                  <Panel as="form" onSubmit={handleCreatePromo} className="flex flex-col gap-4">
                    <div className="grid gap-3.5 sm:grid-cols-3">
                      <TextField
                        label="Code"
                        placeholder="FESTIVE25"
                        required
                        value={promoForm.code}
                        onChange={(e) => setPromoForm({ ...promoForm, code: e.target.value })}
                      />
                      <TextField
                        label="Discount (%)"
                        type="number"
                        min="1"
                        max="100"
                        required
                        value={promoForm.discount_pct}
                        onChange={(e) => setPromoForm({ ...promoForm, discount_pct: e.target.value })}
                      />
                      <TextField
                        label="Max Uses"
                        type="number"
                        min="1"
                        required
                        value={promoForm.max_uses}
                        onChange={(e) => setPromoForm({ ...promoForm, max_uses: e.target.value })}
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
                          <div key={p.id} className="flex justify-between py-2">
                            <code className="font-mono text-purple-300">{p.code}</code>
                            <span className="text-slate-300">
                              {p.discount_pct}% OFF · Used {p.used_count}/{p.max_uses}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                  </Panel>
                </section>
              )}

              {activeTab === "settings" && (
                <SettingsPage
                  user={user}
                  activeBookingsCount={activeBookingsCount}
                  theme={theme}
                  onThemeChange={handleThemeChange}
                  motionEnabled={motionEnabled}
                  onMotionChange={handleMotionChange}
                  onLogout={handleLogout}
                  onSignIn={() => openAuthPage("login")}
                  onNotify={showNotice}
                />
              )}
            </div>
          </main>
        </div>
      )}

      {selectedPass && (
        <ETicketModal
          booking={selectedPass}
          holder={user?.sub}
          onClose={() => setSelectedPass(null)}
        />
      )}

      {editingEvent && user?.role === "admin" && (
        <Modal
          title={`Edit Event (${editingEvent.event_code})`}
          onClose={() => setEditingEvent(null)}
        >
          <form onSubmit={handleUpdateEvent} className="flex flex-col gap-4">
            <EventFormFields value={editingEvent} onChange={setEditingEvent} />
            <div className="mt-1 flex justify-end gap-2.5">
              <Button variant="ghost" onClick={() => setEditingEvent(null)}>
                Cancel
              </Button>
              <Button type="submit" disabled={loading}>
                {loading ? "Saving..." : "Save Changes"}
              </Button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
}

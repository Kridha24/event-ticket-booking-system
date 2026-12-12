import { useCallback, useEffect, useMemo, useState } from "react";
import { api } from "./api";
import AdminDashboard from "./components/AdminDashboard";
import AuroraBackground from "./components/AuroraBackground";
import AuthPage from "./components/AuthPage";
import BookingCard from "./components/BookingCard";
import ETicketModal from "./components/ETicketModal";
import EventCard from "./components/EventCard";
import EventDetailPage from "./components/EventDetailPage";
import EventFilters from "./components/EventFilters";
import EventFormFields, { EMPTY_EVENT_FORM } from "./components/EventFormFields";
import HostAndPromoPage from "./components/HostAndPromoPage";
import SettingsPage from "./components/SettingsPage";
import Sidebar from "./components/Sidebar";
import WelcomeBanner from "./components/WelcomeBanner";
import Button from "./components/ui/Button";
import ConfirmModal from "./components/ui/ConfirmModal";
import { EmptyState, SectionHeader, Toast } from "./components/ui/Layout";
import Modal from "./components/ui/Modal";
import { useAuth } from "./hooks/useAuth";
import { useStagePassData } from "./hooks/useStagePassData";
import { toDatetimeLocal, toEventPayload } from "./lib/events";

export default function App() {
  const [theme, setTheme] = useState(() => localStorage.getItem("stagepass_theme") || "aurora");
  const [colorMode, setColorMode] = useState(
    () => localStorage.getItem("stagepass_color_mode") || "dark"
  );
  const [motionEnabled, setMotionEnabled] = useState(
    () => localStorage.getItem("stagepass_motion") !== "false"
  );
  const [ticketLayout, setTicketLayout] = useState(
    () => localStorage.getItem("stagepass_ticket_layout") || "horizontal"
  );

  const [activeTab, setActiveTab] = useState("discover");
  const [loading, setLoading] = useState(false);
  const [editingEvent, setEditingEvent] = useState(null);
  const [selectedEvent, setSelectedEvent] = useState(null);
  const [selectedPass, setSelectedPass] = useState(null);
  const [confirmAction, setConfirmAction] = useState(null);
  const [eventForm, setEventForm] = useState(EMPTY_EVENT_FORM);
  const [promoForm, setPromoForm] = useState({
    code: "",
    discount_pct: "20",
    max_uses: "25",
    min_tickets: "1",
    expires_at: "",
  });
  const [notice, setNotice] = useState({ type: "", text: "" });

  const showNotice = useCallback((type, text) => {
    setNotice({ type, text });
    setTimeout(() => setNotice({ type: "", text: "" }), 4000);
  }, []);

  const {
    token,
    user,
    authMode,
    setAuthMode,
    authLoading,
    handleAuthSubmit,
    handleUpdateProfile,
    handleLogout: rawLogout,
  } = useAuth(showNotice, (decoded) => {
    setActiveTab(decoded?.role === "admin" ? "analytics" : "discover");
  });

  const {
    events,
    bookings,
    waitlist,
    allBookings,
    usersList,
    analytics,
    health,
    promos,
    filters,
    setFilters,
    loadAdminData,
    refreshAll,
  } = useStagePassData(token, user, showNotice);

  useEffect(() => {
    if (user?.role === "admin" && activeTab === "discover" && !selectedEvent) {
      setActiveTab("analytics");
    } else if (!user && activeTab !== "discover" && activeTab !== "settings") {
      setActiveTab("discover");
    }
  }, [user?.role]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    document.documentElement.setAttribute("data-theme", colorMode);
  }, [colorMode]);

  const handleThemeChange = (nextTheme) => {
    setTheme(nextTheme);
    localStorage.setItem("stagepass_theme", nextTheme);
  };

  const handleColorModeChange = (nextMode) => {
    setColorMode(nextMode);
    localStorage.setItem("stagepass_color_mode", nextMode);
  };

  const handleMotionChange = (nextMotion) => {
    setMotionEnabled(nextMotion);
    localStorage.setItem("stagepass_motion", String(nextMotion));
  };

  const handleTicketLayoutChange = (nextLayout) => {
    setTicketLayout(nextLayout);
    localStorage.setItem("stagepass_ticket_layout", nextLayout);
  };

  const handleLogout = () => {
    rawLogout();
    setSelectedEvent(null);
    setActiveTab("discover");
  };

  const activeBookingsCount = useMemo(
    () => bookings.filter((b) => b.status === "confirmed").length,
    [bookings]
  );

  const handleCreateEvent = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      await api.createEvent(toEventPayload(eventForm));
      setEventForm(EMPTY_EVENT_FORM);
      await refreshAll();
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
      await refreshAll();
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
      await refreshAll();
      showNotice("success", `Added ${seatsToAdd} seat(s).`);
      return true;
    } catch (err) {
      showNotice("error", err.message);
      return false;
    }
  };

  const requestDeleteEvent = (ev) => {
    setConfirmAction({
      title: `Delete "${ev.name}"?`,
      message: `This will permanently remove ${ev.event_code}. Events with active confirmed bookings cannot be deleted.`,
      confirmLabel: "Delete Event",
      onConfirm: async () => {
        await api.deleteEvent(ev.id);
        await refreshAll();
        showNotice("success", "Event deleted.");
      },
    });
  };

  const handleCreatePromo = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      await api.createPromo({
        code: promoForm.code.trim().toUpperCase(),
        discount_pct: Number(promoForm.discount_pct),
        max_uses: Number(promoForm.max_uses),
        min_tickets: Number(promoForm.min_tickets || 1),
        ...(promoForm.expires_at
          ? { expires_at: new Date(promoForm.expires_at).toISOString() }
          : {}),
      });
      setPromoForm({
        code: "",
        discount_pct: "20",
        max_uses: "25",
        min_tickets: "1",
        expires_at: "",
      });
      await loadAdminData();
      showNotice("success", "Promo code activated!");
    } catch (err) {
      showNotice("error", err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleTogglePromo = async (promoId, isActive) => {
    try {
      await api.togglePromo(promoId, isActive);
      await loadAdminData();
      showNotice("success", isActive ? "Promo activated." : "Promo paused.");
    } catch (err) {
      showNotice("error", err.message);
    }
  };

  const requestDeletePromo = (promo) => {
    setConfirmAction({
      title: `Delete promo "${promo.code}"?`,
      message: "Customers will no longer be able to apply this coupon at checkout.",
      confirmLabel: "Delete Promo",
      onConfirm: async () => {
        await api.deletePromo(promo.id);
        await loadAdminData();
        showNotice("success", "Promo deleted.");
      },
    });
  };

  const handleBook = async (event, qty, promo, tierName = null) => {
    try {
      await api.bookTickets({
        event_id: event.id,
        tickets: qty,
        ...(promo ? { promo_code: promo } : {}),
        ...(tierName ? { tier_name: tierName } : {}),
      });
      await refreshAll();
      setSelectedEvent(null);
      setActiveTab("tickets");
      showNotice("success", `Confirmed ${qty} ticket(s)! View your pass in My Bookings.`);
      return true;
    } catch (err) {
      showNotice("error", err.message);
      return false;
    }
  };

  const handleJoinWaitlist = async (ev) => {
    try {
      await api.joinWaitlist(ev.id, 1);
      await refreshAll();
      showNotice("success", `Joined waitlist for ${ev.name}!`);
    } catch (err) {
      showNotice("error", err.message);
    }
  };

  const handleLeaveWaitlist = async (eventId) => {
    try {
      await api.leaveWaitlist(eventId);
      await refreshAll();
      showNotice("success", "Removed from waitlist.");
    } catch (err) {
      showNotice("error", err.message);
    }
  };

  const requestCancelBooking = (booking) => {
    setConfirmAction({
      title: `Cancel Booking #${booking.id}?`,
      message: `Your ${booking.tickets} ticket(s) will be released back to available inventory.`,
      confirmLabel: "Yes, Cancel Booking",
      onConfirm: async () => {
        await api.cancelBooking(booking.id);
        await refreshAll();
        showNotice("success", "Booking cancelled and seats restored.");
      },
    });
  };

  const executeConfirmedAction = async () => {
    if (!confirmAction) return;
    setLoading(true);
    try {
      await confirmAction.onConfirm();
      setConfirmAction(null);
    } catch (err) {
      showNotice("error", err.message);
    } finally {
      setLoading(false);
    }
  };

  const now = new Date();

  return (
    <div className="relative min-h-screen">
      <AuroraBackground theme={theme} colorMode={colorMode} motionEnabled={motionEnabled} />
      <Toast notice={notice} />

      {!user ? (
        <AuthPage
          key={authMode}
          initialMode={authMode}
          loading={authLoading}
          colorMode={colorMode}
          onToggleColorMode={() =>
            handleColorModeChange(colorMode === "dark" ? "light" : "dark")
          }
          onSubmit={handleAuthSubmit}
        />
      ) : (
        <div className="flex min-h-screen flex-col lg:flex-row">
          <Sidebar
            user={user}
            activeTab={activeTab}
            onNavigate={(tab) => {
              setSelectedEvent(null);
              if (tab === "analytics") loadAdminData();
              setActiveTab(tab);
            }}
            activeBookingsCount={activeBookingsCount}
            colorMode={colorMode}
            onToggleColorMode={() =>
              handleColorModeChange(colorMode === "dark" ? "light" : "dark")
            }
            onSignIn={() => setAuthMode("login")}
            onSignUp={() => setAuthMode("signup")}
            onLogout={handleLogout}
          />

          <main className="min-w-0 flex-1 px-4 pt-6 pb-20 sm:px-6">
            <div key={`${activeTab}-${selectedEvent?.id ?? "list"}`} className="w-full animate-panel-in">
              {activeTab === "discover" && selectedEvent && (
                <EventDetailPage
                  event={events.find((e) => e.id === selectedEvent.id) ?? selectedEvent}
                  user={user}
                  now={now}
                  onBack={() => setSelectedEvent(null)}
                  onBook={handleBook}
                />
              )}

              {activeTab === "discover" && !selectedEvent && (
                <>
                  <WelcomeBanner
                    user={user}
                    eventCount={events.length}
                    bookingCount={activeBookingsCount}
                    motionEnabled={motionEnabled}
                  />

                  <section className="mb-4 flex flex-col items-center gap-4 text-center">
                    <EventFilters filters={filters} onChange={setFilters} />
                  </section>

                  {events.length === 0 ? (
                    <EmptyState
                      title="No matching events found"
                      message="Try clearing your search or switching category filters."
                    />
                  ) : (
                    <div className="grid grid-cols-1 gap-7 md:grid-cols-2 xl:grid-cols-3">
                      {events.map((ev) => {
                        const wl = waitlist.find((w) => w.event_id === ev.id);
                        return (
                          <EventCard
                            key={ev.id}
                            event={ev}
                            user={user}
                            now={now}
                            motionEnabled={motionEnabled}
                            waitlistStatus={wl?.status ?? null}
                            onSelect={setSelectedEvent}
                            onJoinWaitlist={handleJoinWaitlist}
                            onAddSeats={handleAddSeats}
                            onEdit={(item) =>
                              setEditingEvent({ ...item, date_time: toDatetimeLocal(item.date_time) })
                            }
                            onDelete={requestDeleteEvent}
                          />
                        );
                      })}
                    </div>
                  )}
                </>
              )}

              {activeTab === "tickets" && (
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
                          onCancel={requestCancelBooking}
                          onViewPass={setSelectedPass}
                        />
                      ))}
                    </div>
                  )}

                  {waitlist.filter((w) => w.status !== "CONVERTED").length > 0 && (
                    <div className="mt-8">
                      <SectionHeader
                        title="My Waitlist"
                        subtitle="Priority notifications when sold-out seats open up."
                      />
                      <div className="grid gap-3 sm:grid-cols-2">
                        {waitlist
                          .filter((w) => w.status !== "CONVERTED")
                          .map((w) => (
                            <div
                              key={w.id}
                              className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-white/15 bg-ink-850/85 p-4"
                            >
                              <div>
                                <div className="flex items-center gap-2">
                                  <strong className="text-sm text-white">
                                    {w.event?.name ?? `Event #${w.event_id}`}
                                  </strong>
                                  <span
                                    className={`rounded-full px-2 py-0.5 text-[10px] font-extrabold uppercase ${
                                      w.status === "NOTIFIED"
                                        ? "bg-emerald-500/20 text-emerald-300"
                                        : "bg-amber-500/20 text-amber-300"
                                    }`}
                                  >
                                    {w.status === "NOTIFIED" ? "Seats Unlocked!" : "Waiting"}
                                  </span>
                                </div>
                                <span className="text-xs text-slate-400">
                                  Requested {w.quantity} ticket(s)
                                </span>
                              </div>
                              <div className="flex gap-2">
                                {w.status === "NOTIFIED" && w.event && (
                                  <Button
                                    size="sm"
                                    onClick={() => {
                                      setSelectedEvent(
                                        events.find((ev) => ev.id === w.event_id) ?? w.event
                                      );
                                      setActiveTab("discover");
                                    }}
                                  >
                                    Book Now
                                  </Button>
                                )}
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  onClick={() => handleLeaveWaitlist(w.event_id)}
                                >
                                  Leave
                                </Button>
                              </div>
                            </div>
                          ))}
                      </div>
                    </div>
                  )}
                </section>
              )}

              {activeTab === "analytics" && user?.role === "admin" && (
                <AdminDashboard
                  analytics={analytics}
                  health={health}
                  promos={promos}
                  allBookings={allBookings}
                  users={usersList}
                  onRefresh={loadAdminData}
                  onNavigate={(tab) => {
                    setSelectedEvent(null);
                    setActiveTab(tab);
                  }}
                />
              )}

              {activeTab === "admin" && user?.role === "admin" && (
                <HostAndPromoPage
                  eventForm={eventForm}
                  onEventFormChange={setEventForm}
                  onCreateEvent={handleCreateEvent}
                  promoForm={promoForm}
                  onPromoFormChange={setPromoForm}
                  onCreatePromo={handleCreatePromo}
                  promos={promos}
                  onTogglePromo={handleTogglePromo}
                  onDeletePromo={requestDeletePromo}
                  onCancel={() => setActiveTab("discover")}
                  loading={loading}
                />
              )}

              {activeTab === "settings" && (
                <SettingsPage
                  user={user}
                  activeBookingsCount={activeBookingsCount}
                  theme={theme}
                  onThemeChange={handleThemeChange}
                  colorMode={colorMode}
                  onColorModeChange={handleColorModeChange}
                  motionEnabled={motionEnabled}
                  onMotionChange={handleMotionChange}
                  onUpdateProfile={handleUpdateProfile}
                  onLogout={handleLogout}
                  onSignIn={() => setAuthMode("login")}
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

      {confirmAction && (
        <ConfirmModal
          title={confirmAction.title}
          message={confirmAction.message}
          confirmLabel={confirmAction.confirmLabel}
          loading={loading}
          onConfirm={executeConfirmedAction}
          onClose={() => setConfirmAction(null)}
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

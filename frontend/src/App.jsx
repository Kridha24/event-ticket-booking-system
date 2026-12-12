import { useCallback, useEffect, useMemo, useState } from "react";
import { api } from "./api";
import AccountDrawer from "./components/AccountDrawer";
import AdminDashboard from "./components/AdminDashboard";
import AuroraBackground from "./components/AuroraBackground";
import AuthPage from "./components/AuthPage";
import BookingCard from "./components/BookingCard";
import ETicketModal from "./components/ETicketModal";
import EventCard from "./components/EventCard";
import EventDetailPage from "./components/EventDetailPage";
import EventFormFields, { EMPTY_EVENT_FORM } from "./components/EventFormFields";
import HeroCarouselBanner from "./components/HeroCarouselBanner";
import HostAndPromoPage from "./components/HostAndPromoPage";
import NotificationsModal from "./components/NotificationsModal";
import SettingsPage from "./components/SettingsPage";
import TopNavbar from "./components/TopNavbar";
import Button from "./components/ui/Button";
import ConfirmModal from "./components/ui/ConfirmModal";
import { EmptyState, SectionHeader, Toast } from "./components/ui/Layout";
import Modal from "./components/ui/Modal";
import { useAuth } from "./hooks/useAuth";
import { useStagePassData } from "./hooks/useStagePassData";
import { isStaffRole } from "./lib/auth";
import { QUICK_EXPLORE_CATEGORIES } from "./lib/categories";
import { toDatetimeLocal, toEventPayload } from "./lib/events";
import { EMPTY_FILTERS, hasActiveFilters } from "./lib/filters";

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
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [pendingIntent, setPendingIntent] = useState(null);
  const [offersOpen, setOffersOpen] = useState(false);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [settingsSection, setSettingsSection] = useState("appearance");
  const [savedEventIds, setSavedEventIds] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem("stagepass_saved_events") || "[]");
    } catch {
      return [];
    }
  });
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
    handleGoogleLogin,
    handleUpdateProfile,
    handleLogout: rawLogout,
  } = useAuth(showNotice, (decoded) => {
    setAuthModalOpen(false);
    if (pendingIntent === "tickets") {
      setActiveTab("tickets");
    } else if (pendingIntent === "host") {
      setActiveTab(isStaffRole(decoded) ? "admin" : "discover");
      if (!isStaffRole(decoded)) {
        showNotice("error", "Organizer or Admin access is required to host events.");
      }
    } else if (pendingIntent === "book" || selectedEvent) {
      setActiveTab("discover");
    } else {
      setActiveTab(isStaffRole(decoded) ? "analytics" : "discover");
    }
    setPendingIntent(null);
  });

  const {
    events,
    eventsError,
    eventsLoading,
    bookings,
    waitlist,
    allBookings,
    usersList,
    analytics,
    health,
    promos,
    activePromos,
    filters,
    setFilters,
    loadAdminData,
    refreshAll,
  } = useStagePassData(token, user, showNotice);

  const openAuth = useCallback(
    (mode = "login", intent = null) => {
      setAuthMode(mode);
      setPendingIntent(intent);
      setAuthModalOpen(true);
    },
    [setAuthMode]
  );

  useEffect(() => {
    if (!user && activeTab !== "discover" && activeTab !== "settings" && activeTab !== "waitlist") {
      setActiveTab("discover");
    }
  }, [user, activeTab]);

  const toggleSaveEvent = useCallback(
    (eventId) => {
      setSavedEventIds((prev) => {
        const exists = prev.includes(eventId);
        const next = exists ? prev.filter((id) => id !== eventId) : [...prev, eventId];
        localStorage.setItem("stagepass_saved_events", JSON.stringify(next));
        showNotice("success", exists ? "Removed from saved events." : "Saved to Waitlist & Saved Events!");
        return next;
      });
    },
    [showNotice]
  );

  const savedEvents = useMemo(
    () => events.filter((ev) => savedEventIds.includes(ev.id)),
    [events, savedEventIds]
  );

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

  const handleBook = async (event, qty, promo, tierName = null, seatLabels = []) => {
    if (!user) {
      openAuth("login", "book");
      return false;
    }
    try {
      await api.bookTickets({
        event_id: event.id,
        tickets: qty,
        ...(promo ? { promo_code: promo } : {}),
        ...(tierName ? { tier_name: tierName } : {}),
        ...(seatLabels?.length ? { seat_labels: seatLabels } : {}),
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
    if (!user) {
      openAuth("login", "waitlist");
      return;
    }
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

      {!user && authModalOpen ? (
        <AuthPage
          key={authMode}
          initialMode={authMode}
          loading={authLoading}
          colorMode={colorMode}
          onToggleColorMode={() =>
            handleColorModeChange(colorMode === "dark" ? "light" : "dark")
          }
          onSubmit={handleAuthSubmit}
          onGoogleLogin={handleGoogleLogin}
          onBack={() => {
            setAuthModalOpen(false);
            setPendingIntent(null);
          }}
        />
      ) : (
        <>
      <TopNavbar
        user={user}
        activeTab={activeTab}
        filters={filters}
        onChangeFilters={setFilters}
        onNavigate={(tab) => {
          setSelectedEvent(null);
          if (tab === "host") {
            setActiveTab("admin");
            return;
          }
          if (tab === "host-denied") {
            showNotice("error", "Admin account required to publish events.");
            return;
          }
          if (tab === "analytics") loadAdminData();
          setActiveTab(tab);
        }}
        onOpenAuth={openAuth}
        onOpenDrawer={() => setDrawerOpen(true)}
        onOpenOffers={() => setOffersOpen(true)}
        activeBookingsCount={activeBookingsCount}
        colorMode={colorMode}
        onToggleColorMode={() =>
          handleColorModeChange(colorMode === "dark" ? "light" : "dark")
        }
      />

      <main className="mx-auto w-full max-w-7xl px-4 pt-6 pb-20 sm:px-6">
        <div key={`${activeTab}-${selectedEvent?.id ?? "list"}`} className="w-full animate-panel-in">
          {activeTab === "discover" && selectedEvent && (
            <EventDetailPage
              event={events.find((e) => e.id === selectedEvent.id) ?? selectedEvent}
              user={user}
              now={now}
              colorMode={colorMode}
              onBack={() => setSelectedEvent(null)}
              onBook={handleBook}
            />
          )}

          {activeTab === "discover" && !selectedEvent && (
            <>
              <HeroCarouselBanner
                events={events}
                motionEnabled={motionEnabled}
                colorMode={colorMode}
                onSelect={setSelectedEvent}
              />

              {/* Quick-Explore Multi-Vertical Category Cards */}
              <section aria-label="Quick explore categories" className="mb-7">
                <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4 lg:grid-cols-7">
                  {QUICK_EXPLORE_CATEGORIES.map((cat) => {
                    const active = filters.category === cat.id;
                    return (
                      <button
                        key={cat.id}
                        type="button"
                        onClick={() =>
                          setFilters({
                            ...filters,
                            category: active ? "All" : cat.id,
                          })
                        }
                        className={`flex items-center gap-2.5 rounded-2xl border px-3.5 py-2.5 text-left transition ${
                          active
                            ? "border-lime-400 bg-lime-400/15 shadow-[0_0_20px_rgb(132_204_22/0.18)]"
                            : "border-white/10 bg-ink-850/75 hover:border-lime-400/40"
                        }`}
                      >
                        <span className="text-xl" aria-hidden="true">
                          {cat.icon}
                        </span>
                        <div className="min-w-0">
                          <span className="block truncate text-xs font-extrabold text-white">
                            {cat.label}
                          </span>
                          <span className="block truncate text-[10px] text-slate-400">
                            {cat.hint}
                          </span>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </section>

              <section className="mb-6 flex flex-wrap items-end justify-between gap-3">
                <div>
                  <h1 className="font-display text-2xl font-black tracking-tight text-white sm:text-3xl">
                    Recommended Events &amp; Live Matches
                  </h1>
                  <p className="text-xs text-slate-400 sm:text-sm">
                    {events.length} upcoming show{events.length === 1 ? "" : "s"} · Instant QR passes &amp; real-time seat locks
                  </p>
                </div>
                {hasActiveFilters(filters) && (
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => setFilters(EMPTY_FILTERS)}
                  >
                    Clear Filters ✕
                  </Button>
                )}
              </section>

              {eventsError ? (
                <EmptyState
                  title="Connecting to StagePass Server..."
                  message={eventsError}
                >
                  <Button onClick={refreshAll}>Retry Connection</Button>
                </EmptyState>
              ) : eventsLoading && events.length === 0 ? (
                <EmptyState
                  title="Loading Live Events..."
                  message="Fetching upcoming shows, cinema screenings, and tables."
                />
              ) : events.length === 0 ? (
                <EmptyState
                  title="No matching events found"
                  message="Try clearing your search, city, or switching category filters."
                />
              ) : (
                <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-5">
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
                        isSaved={savedEventIds.includes(ev.id)}
                        onToggleSave={toggleSaveEvent}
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

              {activeTab === "analytics" && isStaffRole(user) && (
                <AdminDashboard
                  analytics={analytics}
                  health={health}
                  promos={promos}
                  allBookings={allBookings}
                  users={usersList}
                  events={events}
                  onEditEvent={(item) =>
                    setEditingEvent({ ...item, date_time: toDatetimeLocal(item.date_time) })
                  }
                  onDeleteEvent={requestDeleteEvent}
                  onRefresh={loadAdminData}
                  onNavigate={(tab) => {
                    setSelectedEvent(null);
                    setActiveTab(tab);
                  }}
                />
              )}

              {activeTab === "admin" && isStaffRole(user) && (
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

              {activeTab === "waitlist" && (
                <section>
                  <SectionHeader
                    title="Waitlist & Saved Events"
                    subtitle="Track sold-out waitlist promotions and your bookmarked shows."
                  />

                  {waitlist.filter((w) => w.status !== "CONVERTED").length > 0 && (
                    <div className="mb-8">
                      <h2 className="font-display mb-3 text-lg font-extrabold text-white">
                        Priority Waitlist
                      </h2>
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

                  <h2 className="font-display mb-3 text-lg font-extrabold text-white">
                    Saved Events ({savedEvents.length})
                  </h2>
                  {savedEvents.length === 0 ? (
                    <EmptyState
                      title="No saved events yet"
                      message="Tap the ♡ heart icon on any event card to bookmark it here."
                    >
                      <Button onClick={() => setActiveTab("discover")}>Explore Events</Button>
                    </EmptyState>
                  ) : (
                    <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-5">
                      {savedEvents.map((ev) => {
                        const wl = waitlist.find((w) => w.event_id === ev.id);
                        return (
                          <EventCard
                            key={ev.id}
                            event={ev}
                            user={user}
                            now={now}
                            motionEnabled={motionEnabled}
                            waitlistStatus={wl?.status ?? null}
                            isSaved={true}
                            onToggleSave={toggleSaveEvent}
                            onSelect={(item) => {
                              setSelectedEvent(item);
                              setActiveTab("discover");
                            }}
                            onJoinWaitlist={handleJoinWaitlist}
                          />
                        );
                      })}
                    </div>
                  )}
                </section>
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
                  onSignIn={() => openAuth("login")}
                  onNotify={showNotice}
                  initialSection={settingsSection}
                />
              )}
            </div>
          </main>

      <AccountDrawer
        open={drawerOpen}
        user={user}
        colorMode={colorMode}
        activeBookingsCount={activeBookingsCount}
        savedCount={savedEvents.length}
        waitlist={waitlist}
        onClose={() => setDrawerOpen(false)}
        onOpenAuth={openAuth}
        onNavigate={(tab) => {
          setSelectedEvent(null);
          if (tab === "analytics") loadAdminData();
          if (tab === "help") {
            setSettingsSection("docs");
            setActiveTab("settings");
            return;
          }
          if (tab === "settings") {
            setSettingsSection(user ? "profile" : "appearance");
            setActiveTab("settings");
            return;
          }
          setActiveTab(tab);
        }}
        onOpenNotifications={() => setNotificationsOpen(true)}
        onOpenOffers={() => setOffersOpen(true)}
        onLogout={handleLogout}
      />

      <NotificationsModal
        open={notificationsOpen}
        user={user}
        bookings={bookings}
        waitlist={waitlist}
        activePromos={activePromos}
        onClose={() => setNotificationsOpen(false)}
        onBookEvent={(ev) => {
          setSelectedEvent(events.find((item) => item.id === ev.id) ?? ev);
          setActiveTab("discover");
        }}
        onViewPass={setSelectedPass}
        onCopyPromo={(code) => {
          navigator.clipboard?.writeText(code).catch(() => {});
          showNotice("success", `Copied ${code}! Apply it at checkout.`);
        }}
      />

      {offersOpen && (
        <Modal title="Active StagePass Offers" onClose={() => setOffersOpen(false)}>
          <div className="flex flex-col gap-3">
            {(activePromos.length > 0
              ? activePromos
              : [{ code: "WELCOME20", discount_pct: 20, min_tickets: 1 }]
            ).map((offer) => (
              <div
                key={offer.code}
                className="flex items-center justify-between gap-3 rounded-2xl border border-lime-400/30 bg-lime-400/10 p-3.5"
              >
                <div>
                  <span className="font-mono text-sm font-black text-lime-400">{offer.code}</span>
                  <p className="text-xs text-slate-300">
                    {offer.discount_pct}% OFF · Min {offer.min_tickets || 1} ticket(s)
                  </p>
                </div>
                <Button
                  size="sm"
                  onClick={() => {
                    navigator.clipboard?.writeText(offer.code).catch(() => {});
                    showNotice("success", `Copied ${offer.code}! Apply it at checkout.`);
                    setOffersOpen(false);
                  }}
                >
                  Copy Code
                </Button>
              </div>
            ))}
          </div>
        </Modal>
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

      {editingEvent && isStaffRole(user) && (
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
        </>
      )}
    </div>
  );
}

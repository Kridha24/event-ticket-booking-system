import { useCallback, useEffect, useState } from "react";
import { api } from "../api";
import { isStaffRole } from "../lib/auth";
import { EMPTY_FILTERS, hasActiveFilters, toSearchParams } from "../lib/filters";

/**
 * Coordinates StagePass data fetching (events, user bookings, and admin telemetry)
 * with debounced search filtering.
 */
export function useStagePassData(token, user, showNotice) {
  const [events, setEvents] = useState([]);
  const [eventsError, setEventsError] = useState("");
  const [eventsLoading, setEventsLoading] = useState(true);
  const [bookings, setBookings] = useState([]);
  const [waitlist, setWaitlist] = useState([]);
  const [allBookings, setAllBookings] = useState([]);
  const [usersList, setUsersList] = useState([]);
  const [analytics, setAnalytics] = useState(null);
  const [health, setHealth] = useState(null);
  const [promos, setPromos] = useState([]);
  const [activePromos, setActivePromos] = useState([]);
  const [filters, setFilters] = useState(EMPTY_FILTERS);

  const loadEvents = useCallback(async () => {
    setEventsLoading(true);
    try {
      const data = hasActiveFilters(filters)
        ? await api.searchEvents(toSearchParams(filters))
        : await api.getEvents();
      setEvents(data);
      setEventsError("");
    } catch (err) {
      setEventsError(err.message || "Failed to load events.");
      showNotice("error", err.message);
    } finally {
      setEventsLoading(false);
    }
  }, [filters, showNotice]);

  const loadActivePromos = useCallback(async () => {
    try {
      const list = await api.getActivePromos();
      if (Array.isArray(list)) setActivePromos(list);
    } catch {
      // Non-blocking for guests
    }
  }, []);

  const loadBookings = useCallback(async () => {
    if (!token) return;
    try {
      const [bData, wData] = await Promise.all([
        api.getMyBookings(),
        api.getMyWaitlist().catch(() => []),
      ]);
      setBookings(bData);
      setWaitlist(wData);
    } catch {
      setBookings([]);
      setWaitlist([]);
    }
  }, [token]);

  const loadAdminData = useCallback(async () => {
    if (!token || !isStaffRole(user)) return;
    try {
      const [aData, pData, hData, bData, uData] = await Promise.all([
        api.getAnalytics(),
        api.getPromos(),
        api.getHealth().catch(() => null),
        api.getAllBookings().catch(() => []),
        api.getUsers().catch(() => []),
      ]);
      setAnalytics(aData);
      setPromos(pData);
      setHealth(hData);
      setAllBookings(bData);
      setUsersList(uData);
    } catch {
      setAnalytics(null);
      setPromos([]);
      setHealth(null);
      setAllBookings([]);
      setUsersList([]);
    }
  }, [token, user?.role]);

  useEffect(() => {
    const timer = setTimeout(() => {
      loadEvents();
    }, 250);
    return () => clearTimeout(timer);
  }, [loadEvents]);

  useEffect(() => {
    loadActivePromos();
  }, [loadActivePromos]);

  useEffect(() => {
    if (token && user) {
      loadBookings();
      if (isStaffRole(user)) {
        loadAdminData();
      }
    } else if (!token) {
      setBookings([]);
      setWaitlist([]);
      setAllBookings([]);
      setUsersList([]);
      setAnalytics(null);
      setHealth(null);
      setPromos([]);
    }
  }, [token, user, loadBookings, loadAdminData]);

  const refreshAll = useCallback(
    () => Promise.all([loadEvents(), loadActivePromos(), loadBookings(), loadAdminData()]),
    [loadEvents, loadActivePromos, loadBookings, loadAdminData]
  );

  return {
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
    loadEvents,
    loadBookings,
    loadAdminData,
    refreshAll,
  };
}

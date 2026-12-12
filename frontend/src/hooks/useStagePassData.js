import { useCallback, useEffect, useState } from "react";
import { api } from "../api";
import { EMPTY_FILTERS, hasActiveFilters, toSearchParams } from "../lib/filters";

/**
 * Coordinates StagePass data fetching (events, user bookings, and admin telemetry)
 * with debounced search filtering.
 */
export function useStagePassData(token, user, showNotice) {
  const [events, setEvents] = useState([]);
  const [bookings, setBookings] = useState([]);
  const [waitlist, setWaitlist] = useState([]);
  const [allBookings, setAllBookings] = useState([]);
  const [usersList, setUsersList] = useState([]);
  const [analytics, setAnalytics] = useState(null);
  const [health, setHealth] = useState(null);
  const [promos, setPromos] = useState([]);
  const [filters, setFilters] = useState(EMPTY_FILTERS);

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
    if (!token || user?.role !== "admin") return;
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
    if (token && user) {
      loadBookings();
      if (user.role === "admin") {
        loadAdminData();
      }
    } else if (!token) {
      setEvents([]);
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
    () => Promise.all([loadEvents(), loadBookings(), loadAdminData()]),
    [loadEvents, loadBookings, loadAdminData]
  );

  return {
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
    loadEvents,
    loadBookings,
    loadAdminData,
    refreshAll,
  };
}

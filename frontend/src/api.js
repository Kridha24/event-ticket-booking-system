const API_BASE = (
  import.meta.env.VITE_API_BASE_URL ||
  import.meta.env.VITE_API_BASE ||
  "http://localhost:8000"
).replace(/\/+$/, "");

async function request(path, options = {}) {
  const token = localStorage.getItem("token");
  const headers = {
    "Content-Type": "application/json",
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...options.headers,
  };

  let res;
  try {
    res = await fetch(`${API_BASE}${path}`, { ...options, headers });
  } catch {
    throw new Error(
      "Unable to reach StagePass API. If hosted on Render free tier, the server may be waking up—please retry in a few seconds."
    );
  }
  if (res.status === 204) return null;

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    if (res.status === 401 && token) {
      localStorage.removeItem("token");
      window.dispatchEvent(new Event("auth-expired"));
      throw new Error("Session expired. Please sign in again.");
    }
    throw new Error(data.detail || "Request failed");
  }
  return data;
}

export const api = {
  register: (payload) =>
    request("/api/auth/register", { method: "POST", body: JSON.stringify(payload) }),
  login: (payload) =>
    request("/api/auth/login", { method: "POST", body: JSON.stringify(payload) }),
  googleLogin: (credential) =>
    request("/api/auth/google", { method: "POST", body: JSON.stringify({ credential }) }),
  me: () => request("/api/auth/me"),
  refreshToken: () => request("/api/auth/refresh", { method: "POST" }),
  logout: () => request("/api/auth/logout", { method: "POST" }),
  updateProfile: (payload) =>
    request("/api/auth/me", { method: "PUT", body: JSON.stringify(payload) }),
  getEvents: () => request("/api/events"),
  getEventSeats: (eventId) => request(`/api/events/${eventId}/seats`),
  searchEvents: (params = {}) => {
    const query = new URLSearchParams();
    Object.entries(params).forEach(([k, v]) => {
      if (v !== "" && v !== null && v !== undefined && v !== "All") {
        query.append(k, v);
      }
    });
    const qs = query.toString();
    return request(qs ? `/api/events/search?${qs}` : "/api/events");
  },
  getAnalytics: () => request("/api/events/analytics"),
  getHealth: () => request("/api/health"),
  getAllBookings: () => request("/api/bookings"),
  getUsers: () => request("/api/auth/users"),
  createEvent: (payload) =>
    request("/api/events", { method: "POST", body: JSON.stringify(payload) }),
  updateEvent: (id, payload) =>
    request(`/api/events/${id}`, { method: "PUT", body: JSON.stringify(payload) }),
  addSeats: (id, seats) =>
    request(`/api/events/${id}/add-seats`, {
      method: "POST",
      body: JSON.stringify({ seats }),
    }),
  deleteEvent: (id) => request(`/api/events/${id}`, { method: "DELETE" }),
  bookTickets: ({ event_id, ...rest }) =>
    request(`/api/events/${event_id}/book`, {
      method: "POST",
      headers: { "Idempotency-Key": crypto.randomUUID() },
      body: JSON.stringify(rest),
    }),
  createHold: (eventId, payload) =>
    request(`/api/events/${eventId}/hold`, {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  releaseHold: (eventId) =>
    request(`/api/events/${eventId}/hold`, { method: "DELETE" }),
  lockSeats: (eventId, payload) =>
    request(`/api/events/${eventId}/seats/lock`, {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  unlockSeats: (eventId) =>
    request(`/api/events/${eventId}/seats/lock`, { method: "DELETE" }),
  joinWaitlist: (eventId, tickets = 1) =>
    request(`/api/events/${eventId}/waitlist`, {
      method: "POST",
      body: JSON.stringify({ tickets }),
    }),
  leaveWaitlist: (eventId) =>
    request(`/api/events/${eventId}/waitlist`, { method: "DELETE" }),
  getMyWaitlist: () => request("/api/waitlist/me"),
  getMyBookings: () => request("/api/bookings/me"),
  getBookingPass: (id) => request(`/api/bookings/${id}/pass`),
  cancelBooking: (id) => request(`/api/bookings/${id}/cancel`, { method: "POST" }),
  verifyPass: (token) =>
    request("/api/bookings/verify-pass", { method: "POST", body: JSON.stringify({ token }) }),
  verifyTicket: (token) =>
    request("/api/tickets/verify", { method: "POST", body: JSON.stringify({ token }) }),
  getPromos: () => request("/api/promos"),
  getActivePromos: () => request("/api/promos/active"),
  createPromo: (payload) => request("/api/promos", { method: "POST", body: JSON.stringify(payload) }),
  togglePromo: (id, is_active) =>
    request(`/api/promos/${id}`, { method: "PATCH", body: JSON.stringify({ is_active }) }),
  deletePromo: (id) => request(`/api/promos/${id}`, { method: "DELETE" }),
};

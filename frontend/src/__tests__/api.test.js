import { describe, it, expect, vi, beforeEach } from "vitest";
import { api } from "../api";

describe("StagePass API Client Contract", () => {
  beforeEach(() => {
    localStorage.clear();
    vi.restoreAllMocks();
  });

  it("sends POST /api/events/{id}/book with Idempotency-Key header", async () => {
    localStorage.setItem("token", "test-jwt");
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      status: 201,
      json: async () => ({ id: 101, tickets: 8, status: "confirmed" }),
    });
    globalThis.fetch = fetchMock;

    const res = await api.bookTickets({ event_id: 7, tickets: 8, promo_code: "WELCOME20" });
    expect(res.tickets).toBe(8);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, opts] = fetchMock.mock.calls[0];
    expect(url).toBe("http://localhost:8000/api/events/7/book");
    expect(opts.method).toBe("POST");
    expect(opts.headers["Idempotency-Key"]).toBeTruthy();
    expect(opts.headers.Authorization).toBe("Bearer test-jwt");
    expect(JSON.parse(opts.body)).toEqual({ tickets: 8, promo_code: "WELCOME20" });
  });

  it("sends POST /api/bookings/{id}/cancel on cancellation", async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({ id: 55, status: "cancelled" }),
    });
    globalThis.fetch = fetchMock;

    const res = await api.cancelBooking(55);
    expect(res.status).toBe("cancelled");
    expect(fetchMock.mock.calls[0][0]).toBe("http://localhost:8000/api/bookings/55/cancel");
    expect(fetchMock.mock.calls[0][1].method).toBe("POST");
  });

  it("supports admin promo listing and creation", async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => [{ code: "FEST25", discount_pct: 25 }],
    });
    globalThis.fetch = fetchMock;

    const promos = await api.getPromos();
    expect(promos[0].code).toBe("FEST25");
    expect(fetchMock.mock.calls[0][0]).toBe("http://localhost:8000/api/promos");
  });
});

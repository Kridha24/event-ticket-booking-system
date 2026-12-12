import { fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { api } from "../api";
import BookingCard from "../components/BookingCard";

const BASE_BOOKING = {
  id: 42,
  user_id: 1,
  event_id: 7,
  tickets: 2,
  total_price: 1698,
  seat_labels: ["RECLINER-A1", "CLASSIC-A1"],
  booked_at: "2026-12-12T10:00:00Z",
  status: "confirmed",
  event: {
    id: 7,
    event_code: "CIN-7",
    name: "Interstellar IMAX",
    venue: "PVR IMAX, Bengaluru",
    category: "Cinema",
    date_time: "2026-12-25T18:00:00Z",
  },
};

describe("Milestone 2 Booking Cancellation UX", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("calls POST /api/bookings/{id}/cancel via api.cancelBooking", async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({ ...BASE_BOOKING, status: "cancelled" }),
    });
    vi.stubGlobal("fetch", fetchMock);

    const res = await api.cancelBooking(42);
    expect(res.status).toBe("cancelled");
    expect(fetchMock.mock.calls[0][0]).toMatch(/\/api\/bookings\/42\/cancel$/);
    expect(fetchMock.mock.calls[0][1].method).toBe("POST");
  });

  it("renders seat_labels on BookingCard and shows cancelled timestamp after cancellation", () => {
    const onCancel = vi.fn();
    const now = new Date("2026-12-13T00:00:00Z");
    const { rerender } = render(
      <BookingCard booking={BASE_BOOKING} now={now} onCancel={onCancel} onViewPass={vi.fn()} />
    );

    expect(screen.getByText("RECLINER-A1, CLASSIC-A1")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Cancel Booking" }));
    expect(onCancel).toHaveBeenCalledWith(BASE_BOOKING);

    rerender(
      <BookingCard
        booking={{
          ...BASE_BOOKING,
          status: "cancelled",
          cancelled_at: "2026-12-13T01:15:00Z",
        }}
        now={now}
        onCancel={onCancel}
        onViewPass={vi.fn()}
      />
    );

    expect(screen.getByText(/Cancelled on/i)).toBeTruthy();
  });
});

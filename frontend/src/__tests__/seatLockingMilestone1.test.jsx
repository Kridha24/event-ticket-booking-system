import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { api } from "../api";
import EventDetailPage from "../components/EventDetailPage";
import SeatMap3D from "../components/SeatMap3D";

const LOCK_LAYOUT = {
  event_id: 9,
  category: "Cinema",
  layout_type: "cinema",
  screen_label: "ALL EYES THIS WAY — IMAX SCREEN",
  seat_unit: "Seat",
  zones: [
    {
      tier_name: "Recliner VIP",
      price: 1199,
      seats_total: 4,
      seats_available: 3,
      rows: ["A"],
      seats_per_row: 4,
      seat_prefix: "RECLINER",
    },
  ],
  booked_seats: ["RECLINER-A1"],
  held_seats: ["RECLINER-A2"],
};

describe("Milestone 1 Seat Locking UX", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("calls /seats/lock and DELETE /seats/lock via api.lockSeats and api.unlockSeats", async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      status: 201,
      json: async () => ({ id: 1, locked_until: "2026-12-13T00:00:00Z" }),
    });
    vi.stubGlobal("fetch", fetchMock);

    await api.lockSeats(9, { tickets: 1, seat_labels: ["RECLINER-A3"] });
    expect(fetchMock.mock.calls[0][0]).toMatch(/\/api\/events\/9\/seats\/lock$/);
    expect(fetchMock.mock.calls[0][1].method).toBe("POST");

    fetchMock.mockResolvedValueOnce({ ok: true, status: 204 });
    await api.unlockSeats(9);
    expect(fetchMock.mock.calls[1][0]).toMatch(/\/api\/events\/9\/seats\/lock$/);
    expect(fetchMock.mock.calls[1][1].method).toBe("DELETE");
  });

  it("labels locked seats as Locked and refreshes seat map on 409 checkout failure", async () => {
    const getSeatsSpy = vi.spyOn(api, "getEventSeats").mockResolvedValue(LOCK_LAYOUT);
    vi.spyOn(api, "getActivePromos").mockResolvedValue([]);
    vi.spyOn(api, "lockSeats").mockResolvedValue({
      expires_at: new Date(Date.now() + 295_000).toISOString(),
      locked_until: new Date(Date.now() + 295_000).toISOString(),
    });
    vi.spyOn(api, "unlockSeats").mockResolvedValue(null);
    const onBook = vi.fn().mockResolvedValue(false);

    render(
      <EventDetailPage
        event={{
          id: 9,
          event_code: "M1-9",
          name: "Lock Test IMAX",
          venue: "PVR IMAX",
          category: "Cinema",
          date_time: "2026-12-25T18:00:00Z",
          ticket_price: 1199,
          seats_available: 3,
          tiers: [{ name: "Recliner VIP", price: 1199, seats_available: 3 }],
        }}
        user={{ sub: "u@example.com", role: "user" }}
        now={new Date("2026-12-12T12:00:00Z")}
        onBack={vi.fn()}
        onBook={onBook}
      />
    );

    const lockedBtn = await screen.findByRole("button", { name: "Seat RECLINER-A2 Locked" });
    expect(lockedBtn.disabled).toBe(true);

    const availBtn = screen.getByRole("button", { name: "Seat RECLINER-A3" });
    fireEvent.click(availBtn);

    await waitFor(() => {
      expect(screen.getByText(/Proceed to Instant Checkout/)).toBeTruthy();
    });
    fireEvent.click(screen.getByText(/Proceed to Instant Checkout/));

    await waitFor(() => {
      expect(onBook).toHaveBeenCalled();
      expect(getSeatsSpy).toHaveBeenCalledTimes(2);
    });
  });

  it("renders Locked legend in SeatMap3D", () => {
    render(<SeatMap3D layout={LOCK_LAYOUT} selectedSeats={[]} onToggleSeat={vi.fn()} />);
    expect(screen.getByText("Locked")).toBeTruthy();
  });
});

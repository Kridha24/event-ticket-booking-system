import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { api } from "../api";
import ETicketModal from "../components/ETicketModal";
import EventDetailPage from "../components/EventDetailPage";
import SeatMap3D from "../components/SeatMap3D";

const SAMPLE_LAYOUT = {
  event_id: 1,
  category: "Cinema",
  layout_type: "cinema",
  screen_label: "ALL EYES THIS WAY — IMAX SCREEN",
  zones: [
    {
      tier_name: "Recliner VIP",
      price: 1199,
      seats_total: 8,
      seats_available: 6,
      rows: ["A"],
      seats_per_row: 4,
      seat_prefix: "RECLINER",
    },
  ],
  booked_seats: ["RECLINER-A1"],
  held_seats: ["RECLINER-A2"],
};

describe("SeatMap3D & E-Ticket Seat Sync", () => {
  it("renders 3D seat map, disables booked/held seats, and toggles available seats", () => {
    const onToggleSeat = vi.fn();
    render(
      <SeatMap3D
        layout={SAMPLE_LAYOUT}
        selectedTierName="Recliner VIP"
        selectedSeats={["RECLINER-A3"]}
        onToggleSeat={onToggleSeat}
        colorMode="dark"
      />
    );

    expect(screen.getByTestId("seatmap-3d-stage")).toBeTruthy();
    expect(screen.getByText("ALL EYES THIS WAY — IMAX SCREEN")).toBeTruthy();

    const soldBtn = screen.getByRole("button", { name: "Seat RECLINER-A1 Sold" });
    expect(soldBtn.disabled).toBe(true);

    const heldBtn = screen.getByRole("button", { name: "Seat RECLINER-A2 Locked" });
    expect(heldBtn.disabled).toBe(true);

    const selectedBtn = screen.getByRole("button", { name: "Seat RECLINER-A3" });
    expect(selectedBtn.getAttribute("aria-pressed")).toBe("true");

    const availBtn = screen.getByRole("button", { name: "Seat RECLINER-A4" });
    fireEvent.click(availBtn);
    expect(onToggleSeat).toHaveBeenCalledWith("RECLINER-A4", SAMPLE_LAYOUT.zones[0]);
  });

  it("displays booked seat_labels on ETicketModal front and back", () => {
    render(
      <ETicketModal
        booking={{
          id: 42,
          user_id: 1,
          event_id: 1,
          tickets: 2,
          total_price: 2398,
          tier_name: "Recliner VIP",
          seat_labels: ["RECLINER-A3", "RECLINER-A4"],
          booked_at: "2026-12-12T10:00:00Z",
          status: "confirmed",
          event: {
            id: 1,
            event_code: "CIN-1",
            name: "Interstellar IMAX",
            venue: "PVR IMAX, Bengaluru",
            category: "Cinema",
            date_time: "2026-12-25T18:00:00Z",
          },
        }}
        holder="user@example.com"
        onClose={vi.fn()}
      />
    );

    expect(screen.getByText(/SEATS: RECLINER-A3, RECLINER-A4/)).toBeTruthy();
    expect(screen.getByText("RECLINER-A3, RECLINER-A4")).toBeTruthy();
  });

  it("integrates SeatMap3D with EventDetailPage selection bar and Clear seats button", async () => {
    vi.spyOn(api, "getEventSeats").mockResolvedValue(SAMPLE_LAYOUT);
    vi.spyOn(api, "getActivePromos").mockResolvedValue([]);
    vi.spyOn(api, "createHold").mockResolvedValue({
      expires_at: new Date(Date.now() + 300_000).toISOString(),
    });
    vi.spyOn(api, "releaseHold").mockResolvedValue(null);

    render(
      <EventDetailPage
        event={{
          id: 1,
          event_code: "CIN-1",
          name: "Interstellar IMAX",
          venue: "PVR IMAX, Bengaluru",
          category: "Cinema",
          date_time: "2026-12-25T18:00:00Z",
          ticket_price: 499,
          seats_available: 16,
          tiers: [{ name: "Recliner VIP", price: 1199, seats_available: 6 }],
        }}
        user={{ sub: "u@example.com", role: "user" }}
        now={new Date("2026-12-12T12:00:00Z")}
        onBack={vi.fn()}
        onBook={vi.fn()}
      />
    );

    const seatBtn = await screen.findByRole("button", { name: "Seat RECLINER-A3" });
    fireEvent.click(seatBtn);

    await waitFor(() => {
      expect(screen.getByText(/Selected \(1\):/)).toBeTruthy();
    });

    const clearBtn = screen.getByRole("button", { name: "Clear seats" });
    fireEvent.click(clearBtn);

    await waitFor(() => {
      expect(screen.queryByText(/Selected \(1\):/)).toBeNull();
    });
  });

  it("supports mixed-section seat selection with live summed total and displays seat_unit", async () => {
    const MIXED_LAYOUT = {
      event_id: 2,
      category: "Cinema",
      layout_type: "cinema",
      screen_label: "ALL EYES THIS WAY — IMAX SCREEN",
      seat_unit: "Seat",
      zones: [
        {
          tier_name: "Recliner VIP",
          price: 1199,
          seats_total: 4,
          seats_available: 4,
          rows: ["A"],
          seats_per_row: 4,
          seat_prefix: "RECLINER",
        },
        {
          tier_name: "Classic",
          price: 499,
          seats_total: 4,
          seats_available: 4,
          rows: ["A"],
          seats_per_row: 4,
          seat_prefix: "CLASSIC",
        },
      ],
      booked_seats: [],
      held_seats: [],
    };
    vi.spyOn(api, "getEventSeats").mockResolvedValue(MIXED_LAYOUT);
    vi.spyOn(api, "getActivePromos").mockResolvedValue([]);
    vi.spyOn(api, "createHold").mockResolvedValue({
      expires_at: new Date(Date.now() + 300_000).toISOString(),
    });
    vi.spyOn(api, "releaseHold").mockResolvedValue(null);

    render(
      <EventDetailPage
        event={{
          id: 2,
          event_code: "MIX-1",
          name: "Mixed IMAX",
          venue: "PVR IMAX, Mumbai",
          category: "Cinema",
          date_time: "2026-12-25T18:00:00Z",
          ticket_price: 499,
          seats_available: 8,
          tiers: [
            { name: "Recliner VIP", price: 1199, seats_available: 4 },
            { name: "Classic", price: 499, seats_available: 4 },
          ],
        }}
        user={{ sub: "u@example.com", role: "user" }}
        now={new Date("2026-12-12T12:00:00Z")}
        onBack={vi.fn()}
        onBook={vi.fn()}
      />
    );

    const reclinerBtn = await screen.findByRole("button", { name: "Seat RECLINER-A1" });
    const classicBtn = await screen.findByRole("button", { name: "Seat CLASSIC-A1" });
    fireEvent.click(reclinerBtn);
    fireEvent.click(classicBtn);

    await waitFor(() => {
      expect(screen.getByText(/Selected \(2\):/)).toBeTruthy();
      expect(screen.getByText(/Proceed to Instant Checkout · ₹1,698/)).toBeTruthy();
      expect(screen.getByTestId("seatmap-unit-badge").textContent).toContain("Seat");
    });
  });
});

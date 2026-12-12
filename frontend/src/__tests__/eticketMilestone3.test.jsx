import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { api } from "../api";
import AdminDashboard from "../components/AdminDashboard";
import BookingCard from "../components/BookingCard";

const CONFIRMED_BOOKING = {
  id: 88,
  user_id: 1,
  event_id: 3,
  tickets: 1,
  total_price: 999,
  seat_labels: ["ORCHESTR-A1"],
  booked_at: "2026-12-12T10:00:00Z",
  status: "confirmed",
  checked_in_at: null,
  event: {
    id: 3,
    event_code: "TH-3",
    name: "RS256 Theatre Night",
    venue: "NCPA, Mumbai",
    category: "Theatre",
    date_time: "2026-12-28T18:00:00Z",
  },
};

describe("Milestone 3 QR E-Ticket & Check-In Verifier UX", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("calls GET /api/bookings/{id}/pass and POST /api/tickets/verify", async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({ ticket_token: "rs256.jwt.token" }),
    });
    vi.stubGlobal("fetch", fetchMock);

    const pass = await api.getBookingPass(88);
    expect(pass.ticket_token).toBe("rs256.jwt.token");
    expect(fetchMock.mock.calls[0][0]).toMatch(/\/api\/bookings\/88\/pass$/);

    fetchMock.mockResolvedValueOnce({
      ok: true,
      status: 200,
      json: async () => ({ status: "VALID_CHECKED_IN", message: "Valid pass!" }),
    });
    const verified = await api.verifyTicket("rs256.jwt.token");
    expect(verified.status).toBe("VALID_CHECKED_IN");
    expect(fetchMock.mock.calls[1][0]).toMatch(/\/api\/tickets\/verify$/);
  });

  it("shows Checked In status on checked-in BookingCard and hides View E-Ticket when cancelled", () => {
    const now = new Date("2026-12-13T00:00:00Z");
    const { rerender } = render(
      <BookingCard
        booking={{ ...CONFIRMED_BOOKING, checked_in_at: "2026-12-13T01:00:00Z" }}
        now={now}
        onCancel={vi.fn()}
        onViewPass={vi.fn()}
      />
    );
    expect(screen.getByText(/Checked In ✓/i)).toBeTruthy();

    rerender(
      <BookingCard
        booking={{ ...CONFIRMED_BOOKING, status: "cancelled" }}
        now={now}
        onCancel={vi.fn()}
        onViewPass={vi.fn()}
      />
    );
    expect(screen.queryByRole("button", { name: "View E-Ticket" })).toBeNull();
  });

  it("verifies ticket via api.verifyTicket in AdminDashboard Gate Scanner", async () => {
    const verifySpy = vi.spyOn(api, "verifyTicket").mockResolvedValue({
      status: "VALID_CHECKED_IN",
      message: "Valid RS256 pass!",
      event_name: "RS256 Theatre Night",
      attendee_name: "Mihir",
      tickets: 1,
      seat_labels: ["ORCHESTR-A1"],
    });

    render(
      <AdminDashboard
        analytics={null}
        health={null}
        promos={[]}
        allBookings={[]}
        users={[]}
        onRefresh={vi.fn()}
        onNavigate={vi.fn()}
      />
    );

    const input = screen.getByLabelText("Gate pass token");
    fireEvent.change(input, { target: { value: "rs256.jwt.token" } });
    fireEvent.click(screen.getByRole("button", { name: "Verify & Check In" }));

    await waitFor(() => {
      expect(verifySpy).toHaveBeenCalledWith("rs256.jwt.token");
      expect(screen.getByText(/VALID CHECKED IN/i)).toBeTruthy();
    });
  });
});

import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { api } from "../api";
import AdminDashboard from "../components/AdminDashboard";

describe("Gate Check-In Verifier Panel", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("fills the latest confirmed ticket via Use My Ticket and shows Valid, Duplicate, and Invalid states", async () => {
    vi.spyOn(api, "getBookingPass").mockResolvedValue({
      token: "rs256.valid.ticket.token",
    });
    const verifySpy = vi
      .spyOn(api, "verifyTicket")
      .mockResolvedValueOnce({
        status: "VALID_CHECKED_IN",
        message: "Valid Entry — Checked in",
        event_name: "StagePass Live",
        attendee_name: "Demo Attendee",
        tickets: 1,
      })
      .mockResolvedValueOnce({
        status: "ALREADY_CHECKED_IN",
        message: "Duplicate Scan Blocked — Already checked in",
        event_name: "StagePass Live",
        attendee_name: "Demo Attendee",
        tickets: 1,
      })
      .mockRejectedValueOnce(new Error("Invalid or tampered RS256 signature"));

    render(
      <AdminDashboard
        analytics={{
          total_revenue: 1000,
          total_events: 1,
          total_users: 2,
          total_admins: 1,
          overall_occupancy_pct: 10,
          total_tickets_sold: 1,
          total_capacity: 10,
          events: [],
          telemetry: {},
        }}
        health={{ database: "connected" }}
        promos={[]}
        allBookings={[{ id: 77, event_id: 1, tickets: 1, total_price: 1000, status: "confirmed" }]}
        users={[]}
        events={[]}
        onRefresh={vi.fn()}
        onNavigate={vi.fn()}
      />
    );

    // Quick "Use My Ticket" helper populates the token input
    fireEvent.click(screen.getByRole("button", { name: /Use My Ticket/i }));
    const input = screen.getByLabelText("Pass token");
    await waitFor(() => expect(input.value).toBe("rs256.valid.ticket.token"));

    // 1. Valid Entry (green)
    fireEvent.submit(input.closest("form"));
    const validBanner = await screen.findByTestId("gate-scan-result");
    expect(validBanner.className).toMatch(/emerald/);
    expect(validBanner.textContent).toMatch(/VALID CHECKED IN/i);

    // 2. Already Checked In / Duplicate Scan (amber)
    fireEvent.submit(input.closest("form"));
    const dupBanner = await screen.findByTestId("gate-scan-result");
    expect(dupBanner.className).toMatch(/amber/);
    expect(dupBanner.textContent).toMatch(/ALREADY CHECKED IN/i);

    // 3. Invalid or Tampered Signature (red)
    fireEvent.change(input, { target: { value: "tampered.token" } });
    fireEvent.submit(input.closest("form"));
    const errBanner = await screen.findByTestId("gate-scan-result");
    expect(errBanner.className).toMatch(/red/);
    expect(errBanner.textContent).toMatch(/Invalid or tampered RS256 signature/i);

    expect(verifySpy).toHaveBeenCalledTimes(3);
  });
});

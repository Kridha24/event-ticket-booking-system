import { fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import ETicketModal from "../components/ETicketModal";

describe("ETicketModal printable boarding pass", () => {
  afterEach(() => {
    vi.restoreAllMocks();
    delete window.print;
  });

  it("renders a boarding-pass view with a Print / Save Pass button that triggers window.print()", () => {
    const printSpy = vi.fn();
    window.print = printSpy;

    const booking = {
      id: 42,
      event_id: 7,
      tickets: 2,
      total_price: 2998,
      status: "confirmed",
      booked_at: "2026-12-13T10:00:00Z",
      tier_name: "VIP",
      seat_labels: ["VIP-A1", "VIP-A2"],
      event: {
        name: "Coldplay: Music of the Spheres",
        venue: "DY Patil Stadium, Mumbai",
        category: "Concert",
        event_code: "EVT-101",
        date_time: "2026-12-28T19:30:00Z",
      },
    };

    render(<ETicketModal booking={booking} holder="Demo Attendee" onClose={vi.fn()} />);

    const pass = screen.getByTestId("boarding-pass-printable");
    expect(pass).toBeTruthy();
    expect(pass.className).toMatch(/boarding-pass-print/);
    expect(screen.getByText(/#SP-00042/)).toBeTruthy();

    const printBtn = screen.getByRole("button", { name: /Print \/ Save Pass/i });
    fireEvent.click(printBtn);
    expect(printSpy).toHaveBeenCalledTimes(1);
  });
});

import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import BookingCard from "../components/BookingCard";

describe("BookingCard Component", () => {
  const now = new Date("2026-12-12T12:00:00Z");

  it("renders Cancel Booking for confirmed upcoming event and invokes onCancel", () => {
    const onCancel = vi.fn();
    const booking = {
      id: 12,
      event_id: 1,
      user_id: 2,
      tickets: 2,
      total_price: 4000,
      promo_code: "WELCOME20",
      booked_at: "2026-12-12T10:00:00Z",
      status: "confirmed",
      event: {
        id: 1,
        event_code: "EVT-101",
        name: "Coldplay Live",
        venue: "Mumbai",
        category: "Concert",
        date_time: "2026-12-20T18:00:00Z",
      },
    };

    render(
      <BookingCard booking={booking} now={now} onCancel={onCancel} onViewPass={vi.fn()} />
    );

    expect(screen.getByText("Coldplay Live")).toBeTruthy();
    const cancelBtn = screen.getByRole("button", { name: "Cancel Booking" });
    fireEvent.click(cancelBtn);
    expect(onCancel).toHaveBeenCalledWith(booking);
  });

  it("hides Cancel Booking when the event has already started", () => {
    const booking = {
      id: 13,
      event_id: 1,
      user_id: 2,
      tickets: 1,
      total_price: 500,
      booked_at: "2026-12-10T10:00:00Z",
      status: "confirmed",
      event: {
        id: 1,
        event_code: "EVT-101",
        name: "Past Gig",
        venue: "Delhi",
        category: "Concert",
        date_time: "2026-12-11T18:00:00Z",
      },
    };

    render(
      <BookingCard booking={booking} now={now} onCancel={vi.fn()} onViewPass={vi.fn()} />
    );

    expect(screen.queryByRole("button", { name: "Cancel Booking" })).toBeNull();
    expect(screen.getByText(/Event started · cannot cancel/)).toBeTruthy();
  });
});

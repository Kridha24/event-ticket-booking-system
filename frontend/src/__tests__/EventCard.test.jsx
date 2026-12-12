import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { api } from "../api";
import EventCard from "../components/EventCard";
import EventDetailPage from "../components/EventDetailPage";

const BASE_EVENT = {
  id: 1,
  event_code: "EVT-101",
  name: "Coldplay Live",
  venue: "Mumbai",
  category: "Concert",
  date_time: "2026-12-20T18:00:00Z",
  ticket_price: 2000,
  seats_available: 30,
};

describe("EventCard & EventDetailPage", () => {
  const now = new Date("2026-12-12T12:00:00Z");

  it("disables booking and shows Event Started when event has already started", () => {
    render(
      <EventCard
        event={{ ...BASE_EVENT, date_time: "2026-12-11T18:00:00Z" }}
        user={{ sub: "u@example.com", role: "user" }}
        now={now}
        onSelect={vi.fn()}
      />
    );

    const btn = screen.getByRole("button", { name: "Event Started" });
    expect(btn.disabled).toBe(true);
  });

  it("disables booking and shows Sold Out when seats_available is 0", () => {
    render(
      <EventCard
        event={{ ...BASE_EVENT, seats_available: 0 }}
        user={{ sub: "u@example.com", role: "user" }}
        now={now}
        onSelect={vi.fn()}
      />
    );

    const btn = screen.getByRole("button", { name: "Sold Out" });
    expect(btn.disabled).toBe(true);
  });

  it("opens detail view when EventCard is clicked", () => {
    const onSelect = vi.fn();
    render(
      <EventCard
        event={BASE_EVENT}
        user={{ sub: "u@example.com", role: "user" }}
        now={now}
        onSelect={onSelect}
      />
    );

    fireEvent.click(screen.getByRole("button", { name: "Book Tickets →" }));
    expect(onSelect).toHaveBeenCalledWith(BASE_EVENT);
  });

  it("hides customer Book Tickets button for admin and shows management controls", () => {
    render(
      <EventCard
        event={BASE_EVENT}
        user={{ sub: "admin@example.com", role: "admin" }}
        now={now}
        onSelect={vi.fn()}
        onAddSeats={vi.fn()}
        onEdit={vi.fn()}
        onDelete={vi.fn()}
      />
    );

    expect(screen.queryByRole("button", { name: "Book Tickets →" })).toBeNull();
    expect(screen.getByRole("button", { name: "+ Seats" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Edit" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Delete" })).toBeTruthy();
  });

  it("renders user details, applies WELCOME20 offer, and books >6 tickets on EventDetailPage", async () => {
    vi.spyOn(api, "getActivePromos").mockResolvedValue([
      { code: "WELCOME20", discount_pct: 20, min_tickets: 1 },
    ]);
    vi.spyOn(api, "createHold").mockResolvedValue({
      expires_at: new Date(Date.now() + 300_000).toISOString(),
    });
    vi.spyOn(api, "releaseHold").mockResolvedValue(null);
    const onBook = vi.fn().mockResolvedValue(true);
    render(
      <EventDetailPage
        event={BASE_EVENT}
        user={{ name: "Mihir", sub: "mihir@example.com", role: "user" }}
        now={now}
        onBack={vi.fn()}
        onBook={onBook}
      />
    );

    expect(screen.getByText("Mihir")).toBeTruthy();
    expect(screen.getByText("mihir@example.com")).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "Apply WELCOME20" }));
    const qtyInput = screen.getByLabelText("Tickets for Coldplay Live");
    fireEvent.change(qtyInput, { target: { value: "8" } });

    const confirmBtn = screen.getByRole("button", { name: /Confirm & Book · ₹12,800/ });
    fireEvent.click(confirmBtn);

    await waitFor(() => {
      expect(onBook).toHaveBeenCalledWith(BASE_EVENT, 8, "WELCOME20");
    });
  });
});

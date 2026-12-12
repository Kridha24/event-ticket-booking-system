import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import EventCard from "../components/EventCard";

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

describe("EventCard Component", () => {
  const now = new Date("2026-12-12T12:00:00Z");

  it("disables booking and shows Event Started when event has already started", () => {
    render(
      <EventCard
        event={{ ...BASE_EVENT, date_time: "2026-12-11T18:00:00Z" }}
        user={{ sub: "u@example.com", role: "user" }}
        now={now}
        onBook={vi.fn()}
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
        onBook={vi.fn()}
      />
    );

    const btn = screen.getByRole("button", { name: "Sold Out" });
    expect(btn.disabled).toBe(true);
  });

  it("supports booking > 6 tickets with a promo code", async () => {
    const onBook = vi.fn().mockResolvedValue(true);
    render(
      <EventCard
        event={BASE_EVENT}
        user={{ sub: "u@example.com", role: "user" }}
        now={now}
        onBook={onBook}
      />
    );

    const qtyInput = screen.getByLabelText("Tickets for Coldplay Live");
    fireEvent.change(qtyInput, { target: { value: "8" } });

    const promoInput = screen.getByLabelText("Promo code for Coldplay Live");
    fireEvent.change(promoInput, { target: { value: "welcome20" } });

    const bookBtn = screen.getByRole("button", { name: /Book · ₹16,000/ });
    expect(bookBtn.disabled).toBe(false);
    fireEvent.click(bookBtn);

    await waitFor(() => {
      expect(onBook).toHaveBeenCalledWith(BASE_EVENT, 8, "WELCOME20");
    });
  });
});

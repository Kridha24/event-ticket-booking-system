import { describe, expect, it } from "vitest";
import { canCancelBooking, getEventStatus } from "../lib/events";
import { EMPTY_FILTERS, hasActiveFilters, toSearchParams } from "../lib/filters";

describe("Event & Booking Business Rules", () => {
  const now = new Date("2026-12-12T12:00:00Z");

  it("derives sold-out, started, and low-seat states accurately", () => {
    expect(
      getEventStatus({ seats_available: 50, date_time: "2026-12-13T12:00:00Z" }, now)
    ).toEqual({ isSoldOut: false, isStarted: false, isLow: false, canBook: true });

    expect(
      getEventStatus({ seats_available: 10, date_time: "2026-12-13T12:00:00Z" }, now)
    ).toEqual({ isSoldOut: false, isStarted: false, isLow: true, canBook: true });

    expect(
      getEventStatus({ seats_available: 0, date_time: "2026-12-13T12:00:00Z" }, now)
    ).toEqual({ isSoldOut: true, isStarted: false, isLow: false, canBook: false });

    expect(
      getEventStatus({ seats_available: 25, date_time: "2026-12-12T11:00:00Z" }, now)
    ).toEqual({ isSoldOut: false, isStarted: true, isLow: false, canBook: false });
  });

  it("allows cancellation only for confirmed bookings before event start", () => {
    expect(
      canCancelBooking(
        { status: "confirmed", event: { date_time: "2026-12-15T12:00:00Z" } },
        now
      )
    ).toBe(true);

    expect(
      canCancelBooking(
        { status: "confirmed", event: { date_time: "2026-12-12T10:00:00Z" } },
        now
      )
    ).toBe(false);

    expect(
      canCancelBooking(
        { status: "cancelled", event: { date_time: "2026-12-15T12:00:00Z" } },
        now
      )
    ).toBe(false);

    expect(canCancelBooking({ status: "confirmed", event: null }, now)).toBe(false);
  });

  it("maps active UI filters to search query params", () => {
    expect(hasActiveFilters(EMPTY_FILTERS)).toBe(false);

    const active = {
      ...EMPTY_FILTERS,
      category: "Concert",
      name: "  Coldplay ",
      maxPrice: "2500",
    };
    expect(hasActiveFilters(active)).toBe(true);
    expect(toSearchParams(active)).toEqual({
      category: "Concert",
      name: "Coldplay",
      venue: undefined,
      min_price: undefined,
      max_price: 2500,
      start_date: undefined,
      end_date: undefined,
    });
  });
});

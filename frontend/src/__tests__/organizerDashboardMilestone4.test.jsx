import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import AdminDashboard from "../components/AdminDashboard";
import { EMPTY_EVENT_FORM } from "../components/EventFormFields";
import HostAndPromoPage from "../components/HostAndPromoPage";
import TopNavbar from "../components/TopNavbar";
import { EMPTY_FILTERS } from "../lib/filters";

describe("Milestone 4 Organizer / Admin Dashboard & ListYourShow", () => {
  it("allows organizer role to open ListYourShow while blocking regular users", () => {
    const onNavigate = vi.fn();
    const { rerender } = render(
      <TopNavbar
        user={{ name: "Org", sub: "org@example.com", role: "organizer" }}
        activeTab="discover"
        filters={EMPTY_FILTERS}
        onChangeFilters={vi.fn()}
        onNavigate={onNavigate}
        onOpenAuth={vi.fn()}
        onOpenDrawer={vi.fn()}
        onOpenOffers={vi.fn()}
      />
    );

    fireEvent.click(screen.getByRole("button", { name: "ListYourShow" }));
    expect(onNavigate).toHaveBeenCalledWith("host");

    rerender(
      <TopNavbar
        user={{ name: "User", sub: "u@example.com", role: "user" }}
        activeTab="discover"
        filters={EMPTY_FILTERS}
        onChangeFilters={vi.fn()}
        onNavigate={onNavigate}
        onOpenAuth={vi.fn()}
        onOpenDrawer={vi.fn()}
        onOpenOffers={vi.fn()}
      />
    );
    fireEvent.click(screen.getByRole("button", { name: "ListYourShow" }));
    expect(onNavigate).toHaveBeenCalledWith("host-denied");
  });

  it("submits ListYourShow event form in HostAndPromoPage", () => {
    const onCreateEvent = vi.fn((e) => e.preventDefault());
    render(
      <HostAndPromoPage
        eventForm={{
          ...EMPTY_EVENT_FORM,
          event_code: "EVT-900",
          name: "StagePass Indie Fest",
          venue: "Mumbai",
          date_time: "2026-12-30T19:00",
          ticket_price: "999",
          seats_available: "100",
        }}
        onEventFormChange={vi.fn()}
        onCreateEvent={onCreateEvent}
        promoForm={{ code: "", discount_pct: "20", max_uses: "25", min_tickets: "1", expires_at: "" }}
        onPromoFormChange={vi.fn()}
        onCreatePromo={vi.fn()}
        promos={[]}
        onTogglePromo={vi.fn()}
        onDeletePromo={vi.fn()}
        onCancel={vi.fn()}
        loading={false}
      />
    );

    fireEvent.submit(screen.getByRole("button", { name: /Publish Event/i }).closest("form"));
    expect(onCreateEvent).toHaveBeenCalledTimes(1);
  });

  it("renders Manage Listed Shows table with Edit and Delete actions in AdminDashboard", () => {
    const onEditEvent = vi.fn();
    const onDeleteEvent = vi.fn();
    const sampleEv = {
      id: 5,
      event_code: "EVT-500",
      name: "Dashboard Managed Show",
      venue: "Delhi NCR",
      category: "Concert",
      date_time: "2026-12-29T18:00:00Z",
      ticket_price: 1500,
      seats_available: 60,
    };

    render(
      <AdminDashboard
        analytics={{
          summary: {
            total_events: 1,
            confirmed_bookings: 4,
            total_revenue: 6000,
            total_tickets_sold: 4,
            cancelled_bookings: 0,
            total_seats_remaining: 60,
            occupancy_pct: 6.2,
          },
          events: [],
          telemetry: { counters: {}, recent: [] },
        }}
        health={{ database: "connected" }}
        events={[sampleEv]}
        promos={[]}
        allBookings={[]}
        users={[]}
        onRefresh={vi.fn()}
        onNavigate={vi.fn()}
        onEditEvent={onEditEvent}
        onDeleteEvent={onDeleteEvent}
      />
    );

    expect(screen.getByText("Manage Listed Shows")).toBeTruthy();
    expect(screen.getByText("Dashboard Managed Show")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Edit" }));
    expect(onEditEvent).toHaveBeenCalledWith(sampleEv);
    fireEvent.click(screen.getByRole("button", { name: "Delete" }));
    expect(onDeleteEvent).toHaveBeenCalledWith(sampleEv);
  });
});

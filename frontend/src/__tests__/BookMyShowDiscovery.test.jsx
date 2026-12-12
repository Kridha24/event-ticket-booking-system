import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import AccountDrawer from "../components/AccountDrawer";
import AuthModal from "../components/AuthModal";
import EventDetailPage from "../components/EventDetailPage";
import HeroCarouselBanner from "../components/HeroCarouselBanner";
import NotificationsModal from "../components/NotificationsModal";
import TopNavbar from "../components/TopNavbar";
import { EMPTY_FILTERS } from "../lib/filters";

const SAMPLE_EVENTS = [
  {
    id: 1,
    event_code: "EVT-101",
    name: "Coldplay: Music of the Spheres",
    venue: "DY Patil Stadium, Mumbai",
    category: "Concert",
    date_time: "2026-12-25T19:00:00Z",
    ticket_price: 2500,
    seats_available: 120,
  },
  {
    id: 2,
    event_code: "EVT-102",
    name: "IPL Final Clash",
    venue: "Chinnaswamy Stadium, Bengaluru",
    category: "Sports",
    date_time: "2026-12-28T19:30:00Z",
    ticket_price: 1800,
    seats_available: 45,
  },
];

describe("BookMyShow-style Discovery Shell", () => {
  it("renders TopNavbar with search, city selector, category strip, and Sign In for guests", () => {
    const onChangeFilters = vi.fn();
    const onOpenAuth = vi.fn();
    const onOpenDrawer = vi.fn();
    const onNavigate = vi.fn();

    render(
      <TopNavbar
        user={null}
        activeTab="discover"
        filters={EMPTY_FILTERS}
        onChangeFilters={onChangeFilters}
        onNavigate={onNavigate}
        onOpenAuth={onOpenAuth}
        onOpenDrawer={onOpenDrawer}
        onOpenOffers={vi.fn()}
        colorMode="dark"
        onToggleColorMode={vi.fn()}
      />
    );

    expect(screen.getByPlaceholderText(/Search for concerts, matches/i)).toBeTruthy();
    expect(screen.getByRole("button", { name: "Cinema" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Dining" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Cafes" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Live Sports" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "ListYourShow" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Offers" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Your Bookings" })).toBeTruthy();

    fireEvent.change(screen.getByLabelText("City filter"), { target: { value: "Mumbai" } });
    expect(onChangeFilters).toHaveBeenCalledWith({ ...EMPTY_FILTERS, venue: "Mumbai" });

    fireEvent.click(screen.getByRole("button", { name: "Live Sports" }));
    expect(onChangeFilters).toHaveBeenCalledWith({ ...EMPTY_FILTERS, category: "Sports" });

    fireEvent.click(screen.getByRole("button", { name: "Sign In" }));
    expect(onOpenAuth).toHaveBeenCalledWith("login");

    fireEvent.click(screen.getByRole("button", { name: "Open account menu" }));
    expect(onOpenDrawer).toHaveBeenCalledTimes(1);
  });

  it("renders HeroCarouselBanner, advances slides, and triggers Book Now", () => {
    const onSelect = vi.fn();
    render(<HeroCarouselBanner events={SAMPLE_EVENTS} motionEnabled={false} onSelect={onSelect} />);

    expect(screen.getByRole("heading", { name: "Coldplay: Music of the Spheres" })).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "Next slide" }));
    expect(screen.getByRole("heading", { name: "IPL Final Clash" })).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: /Book Now/i }));
    expect(onSelect).toHaveBeenCalledWith(SAMPLE_EVENTS[1]);
  });

  it("renders AuthModal with Sign In / Create Account tabs and submits form", () => {
    const onSubmit = vi.fn();
    render(
      <AuthModal
        open={true}
        initialMode="login"
        colorMode="light"
        onClose={vi.fn()}
        onSubmit={onSubmit}
      />
    );

    fireEvent.click(screen.getByRole("tab", { name: "Create Account" }));
    expect(screen.getByPlaceholderText("Your full name")).toBeTruthy();

    fireEvent.change(screen.getByPlaceholderText("Your full name"), {
      target: { value: "Riya Sharma" },
    });
    fireEvent.change(screen.getByPlaceholderText("you@example.com"), {
      target: { value: "riya@example.com" },
    });
    fireEvent.change(screen.getByPlaceholderText("Minimum 6 characters"), {
      target: { value: "Secret123" },
    });
    fireEvent.click(screen.getByRole("button", { name: /Create Account & Continue/i }));

    expect(onSubmit).toHaveBeenCalledWith("signup", {
      name: "Riya Sharma",
      email: "riya@example.com",
      password: "Secret123",
    });
  });

  it("renders AccountDrawer in logged-out Hey! state with lock badges and Login / Register CTA", () => {
    const onOpenAuth = vi.fn();
    const onClose = vi.fn();

    render(
      <AccountDrawer
        open={true}
        user={null}
        colorMode="light"
        onClose={onClose}
        onOpenAuth={onOpenAuth}
        onNavigate={vi.fn()}
        onOpenOffers={vi.fn()}
        onLogout={vi.fn()}
      />
    );

    expect(screen.getByText("Hey!")).toBeTruthy();
    expect(screen.getByText("Your Bookings")).toBeTruthy();
    expect(screen.getAllByLabelText("Locked").length).toBeGreaterThanOrEqual(2);

    fireEvent.click(screen.getByRole("button", { name: "Login / Register" }));
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(onOpenAuth).toHaveBeenCalledWith("login");
  });

  it("renders AccountDrawer for authenticated admin, wires menu clicks, and closes on Escape", () => {
    const onClose = vi.fn();
    const onNavigate = vi.fn();
    const onOpenNotifications = vi.fn();

    render(
      <AccountDrawer
        open={true}
        user={{ name: "Admin", sub: "admin@example.com", role: "admin" }}
        colorMode="dark"
        activeBookingsCount={2}
        savedCount={3}
        waitlist={[{ id: 1, status: "NOTIFIED" }]}
        onClose={onClose}
        onOpenAuth={vi.fn()}
        onNavigate={onNavigate}
        onOpenNotifications={onOpenNotifications}
        onOpenOffers={vi.fn()}
        onLogout={vi.fn()}
      />
    );

    expect(screen.getByText("Hey, Admin!")).toBeTruthy();
    expect(screen.getByText("Gate Pass Scanner & Admin Console")).toBeTruthy();

    fireEvent.click(screen.getByText("Notifications"));
    expect(onOpenNotifications).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByText("Waitlist & Saved Events"));
    expect(onNavigate).toHaveBeenCalledWith("waitlist");

    fireEvent.click(screen.getByText("Help & Support"));
    expect(onNavigate).toHaveBeenCalledWith("help");

    fireEvent.keyDown(window, { key: "Escape" });
    expect(onClose).toHaveBeenCalled();
  });

  it("renders NotificationsModal with unlocked waitlist, booking pass, and active offer", () => {
    const onCopyPromo = vi.fn();
    render(
      <NotificationsModal
        open={true}
        user={{ sub: "u@example.com", role: "user" }}
        bookings={[{ id: 9, status: "confirmed", event_id: 1, event: SAMPLE_EVENTS[0] }]}
        waitlist={[{ id: 4, status: "NOTIFIED", quantity: 2, event_id: 2, event: SAMPLE_EVENTS[1] }]}
        activePromos={[{ code: "WELCOME20", discount_pct: 20, min_tickets: 1 }]}
        onClose={vi.fn()}
        onBookEvent={vi.fn()}
        onViewPass={vi.fn()}
        onCopyPromo={onCopyPromo}
      />
    );

    expect(screen.getByText("IPL Final Clash")).toBeTruthy();
    expect(screen.getByText("Coldplay: Music of the Spheres")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Copy" }));
    expect(onCopyPromo).toHaveBeenCalledWith("WELCOME20");
  });

  it("renders domain-aware tier & unit labels for Cinema and Dining on EventDetailPage", () => {
    const now = new Date("2026-12-12T12:00:00Z");
    const { rerender } = render(
      <EventDetailPage
        event={{
          id: 11,
          event_code: "CIN-1",
          name: "Interstellar IMAX",
          venue: "PVR IMAX, Bengaluru",
          category: "Cinema",
          date_time: "2026-12-25T18:00:00Z",
          ticket_price: 499,
          seats_available: 20,
          tiers: [{ name: "Recliner VIP", price: 1199, seats_available: 10 }],
        }}
        user={null}
        now={now}
        onBack={vi.fn()}
        onBook={vi.fn()}
      />
    );

    expect(screen.getByText("Select Screen Tier")).toBeTruthy();
    expect(screen.getByText("Seats Available")).toBeTruthy();

    rerender(
      <EventDetailPage
        event={{
          id: 12,
          event_code: "DIN-1",
          name: "Skyline Rooftop Tasting",
          venue: "Aer, Mumbai",
          category: "Dining",
          date_time: "2026-12-26T20:00:00Z",
          ticket_price: 2499,
          seats_available: 12,
          tiers: [{ name: "Private Cabana", price: 5499, seats_available: 4 }],
        }}
        user={null}
        now={now}
        onBack={vi.fn()}
        onBook={vi.fn()}
      />
    );

    expect(screen.getByText("Select Table / Tier")).toBeTruthy();
    expect(screen.getByText("Tables / Covers Available")).toBeTruthy();
  });
});

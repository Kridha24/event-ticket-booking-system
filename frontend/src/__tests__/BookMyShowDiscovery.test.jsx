import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import AuthModal from "../components/AuthModal";
import HeroCarouselBanner from "../components/HeroCarouselBanner";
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
    const onNavigate = vi.fn();

    render(
      <TopNavbar
        user={null}
        activeTab="discover"
        filters={EMPTY_FILTERS}
        onChangeFilters={onChangeFilters}
        onNavigate={onNavigate}
        onOpenAuth={onOpenAuth}
        onOpenOffers={vi.fn()}
        onLogout={vi.fn()}
        colorMode="dark"
        onToggleColorMode={vi.fn()}
      />
    );

    expect(screen.getByPlaceholderText(/Search for Matches, Concerts/i)).toBeTruthy();
    expect(screen.getByRole("button", { name: "Live Sports" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "ListYourShow" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Offers" })).toBeTruthy();

    fireEvent.change(screen.getByLabelText("City filter"), { target: { value: "Mumbai" } });
    expect(onChangeFilters).toHaveBeenCalledWith({ ...EMPTY_FILTERS, venue: "Mumbai" });

    fireEvent.click(screen.getByRole("button", { name: "Live Sports" }));
    expect(onChangeFilters).toHaveBeenCalledWith({ ...EMPTY_FILTERS, category: "Sports" });

    fireEvent.click(screen.getByRole("button", { name: "Sign In" }));
    expect(onOpenAuth).toHaveBeenCalledWith("login");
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
});

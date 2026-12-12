import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import AuthPage from "../components/AuthPage";
import SettingsPage from "../components/SettingsPage";
import Sidebar from "../components/Sidebar";
import WelcomeBanner from "../components/WelcomeBanner";

describe("Sidebar, WelcomeBanner, and SettingsPage", () => {
  it("greets the user by name in WelcomeBanner", () => {
    render(
      <WelcomeBanner
        user={{ name: "Mihir Gupta", sub: "mihir@example.com", role: "user" }}
        eventCount={10}
        bookingCount={2}
      />
    );
    expect(screen.getByText(/Welcome back, Mihir Gupta!/)).toBeTruthy();
    expect(screen.getByText("10")).toBeTruthy();
  });

  it("navigates to Settings & Docs from the left Sidebar", () => {
    const onNavigate = vi.fn();
    render(
      <Sidebar
        user={{ name: "Mihir", sub: "mihir@example.com", role: "user" }}
        activeTab="discover"
        onNavigate={onNavigate}
        activeBookingsCount={1}
        onSignIn={vi.fn()}
        onSignUp={vi.fn()}
        onLogout={vi.fn()}
      />
    );
    fireEvent.click(screen.getAllByText("Settings & Docs")[0]);
    expect(onNavigate).toHaveBeenCalledWith("settings");
  });

  it("switches Settings sections (Appearance, Dark/Light mode, Profile edit, Documentation, About & GitHub, Feedback)", async () => {
    const onThemeChange = vi.fn();
    const onColorModeChange = vi.fn();
    const onUpdateProfile = vi.fn().mockResolvedValue(true);
    const onNotify = vi.fn();
    render(
      <SettingsPage
        user={{ name: "Mihir", sub: "mihir@example.com", role: "user", user_id: 4 }}
        activeBookingsCount={2}
        theme="aurora"
        onThemeChange={onThemeChange}
        colorMode="dark"
        onColorModeChange={onColorModeChange}
        motionEnabled={true}
        onMotionChange={vi.fn()}
        onUpdateProfile={onUpdateProfile}
        onLogout={vi.fn()}
        onSignIn={vi.fn()}
        onNotify={onNotify}
      />
    );

    fireEvent.click(screen.getByText("☀️ Light"));
    expect(onColorModeChange).toHaveBeenCalledWith("light");

    fireEvent.click(screen.getByText("Cyber Ocean"));
    expect(onThemeChange).toHaveBeenCalledWith("ocean");

    fireEvent.click(screen.getByText("Profile"));
    fireEvent.click(screen.getByRole("button", { name: "Edit Profile" }));
    fireEvent.change(screen.getByLabelText("Display Name"), {
      target: { value: "Mihir Shekhar" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Save Changes" }));
    await waitFor(() => {
      expect(onUpdateProfile).toHaveBeenCalledWith("Mihir Shekhar");
    });

    fireEvent.click(screen.getByText("Documentation"));
    expect(screen.getByText("REST API Reference")).toBeTruthy();

    fireEvent.click(screen.getByText("About & GitHub"));
    expect(screen.getByText(/Open on GitHub/)).toBeTruthy();

    fireEvent.click(screen.getByText("Feedback"));
    fireEvent.change(screen.getByPlaceholderText(/Tell us what you liked/), {
      target: { value: "Love the aurora motion!" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Submit Feedback" }));
    expect(onNotify).toHaveBeenCalledWith("success", "Thanks for your feedback! Saved locally.");
  });

  it("renders AuthPage 3D showcase, switches tabs, and toggles Light/Dark theme", () => {
    const onToggleColorMode = vi.fn();
    render(
      <AuthPage
        initialMode="login"
        loading={false}
        colorMode="light"
        onToggleColorMode={onToggleColorMode}
        onSubmit={vi.fn()}
      />
    );

    expect(screen.getByText("Sign in to manage your bookings or hosted events.")).toBeTruthy();
    expect(screen.getByTestId("holographic-vip-pass")).toBeTruthy();
    expect(screen.getByText("STAGEPASS")).toBeTruthy();
    expect(screen.getByText("VIP ACCESS")).toBeTruthy();
    expect(screen.getByText("A1")).toBeTruthy();

    fireEvent.click(screen.getByRole("tab", { name: "Create Account" }));
    expect(screen.getByText("Create your account to reserve verified seats.")).toBeTruthy();

    const toggle = screen.getByRole("button", { name: "Toggle color theme" });
    fireEvent.click(toggle);
    expect(onToggleColorMode).toHaveBeenCalledTimes(1);
  });
});

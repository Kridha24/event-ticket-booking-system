import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import AuthPage from "../components/AuthPage";

describe("AuthPage demo autofill and Google OAuth removal", () => {
  it("renders standard email/password auth without Google Sign-In UI", () => {
    render(<AuthPage initialMode="login" loading={false} onSubmit={vi.fn()} />);

    expect(screen.queryByText(/Continue with Google/i)).toBeNull();
    expect(screen.queryByTestId("google-signin-button")).toBeNull();
    expect(screen.getByPlaceholderText("you@example.com")).toBeTruthy();
  });

  it("autofills demo attendee and demo organizer credentials with one click", () => {
    render(<AuthPage initialMode="login" loading={false} onSubmit={vi.fn()} />);

    const emailInput = screen.getByPlaceholderText("you@example.com");
    const passwordInput = screen.getByPlaceholderText("••••••••");

    fireEvent.click(screen.getByRole("button", { name: /Fill Demo Attendee/i }));
    expect(emailInput.value).toBe("demo@stagepass.dev");
    expect(passwordInput.value).toBe("DemoPass123!");

    fireEvent.click(screen.getByRole("button", { name: /Fill Demo Organizer/i }));
    expect(emailInput.value).toBe("host@stagepass.dev");
    expect(passwordInput.value).toBe("HostPass123!");
  });
});

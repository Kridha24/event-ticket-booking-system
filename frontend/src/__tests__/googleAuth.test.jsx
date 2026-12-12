import { fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { api } from "../api";
import AuthPage from "../components/AuthPage";

describe("Google Auth frontend integration", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("calls POST /api/auth/google via api.googleLogin", async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({ access_token: "rs256-token" }),
    });
    vi.stubGlobal("fetch", fetchMock);

    const res = await api.googleLogin("google-cred-xyz");
    expect(res.access_token).toBe("rs256-token");
    expect(fetchMock.mock.calls[0][0]).toMatch(/\/api\/auth\/google$/);
    expect(fetchMock.mock.calls[0][1].method).toBe("POST");
    expect(fetchMock.mock.calls[0][1].body).toBe(JSON.stringify({ credential: "google-cred-xyz" }));
  });

  it("renders Google Sign-In button on AuthPage when googleClientId is provided", () => {
    const onGoogleLogin = vi.fn();
    render(
      <AuthPage
        initialMode="login"
        loading={false}
        googleClientId="test-client-id"
        onGoogleLogin={onGoogleLogin}
        onSubmit={vi.fn()}
      />
    );

    const btn = screen.getByRole("button", { name: /Continue with Google/i });
    expect(btn).toBeTruthy();
    fireEvent.click(btn);
  });
});

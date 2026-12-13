import { render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { api } from "../api";
import AuthPage from "../components/AuthPage";

describe("Google Auth frontend integration", () => {
  afterEach(() => {
    vi.restoreAllMocks();
    delete window.google;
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

  it("trims googleClientId, renders official GIS button, and forwards credential callback", () => {
    const initialize = vi.fn();
    const renderButton = vi.fn();
    window.google = {
      accounts: {
        id: {
          initialize,
          renderButton,
        },
      },
    };

    const onGoogleLogin = vi.fn();
    render(
      <AuthPage
        initialMode="login"
        loading={false}
        googleClientId="  test-client-id  "
        onGoogleLogin={onGoogleLogin}
        onSubmit={vi.fn()}
      />
    );

    const container = screen.getByTestId("google-signin-button");
    expect(container).toBeTruthy();
    expect(initialize).toHaveBeenCalledWith({
      client_id: "test-client-id",
      callback: expect.any(Function),
    });
    expect(renderButton).toHaveBeenCalledWith(container, {
      theme: "outline",
      size: "large",
      width: "100%",
    });

    const { callback } = initialize.mock.calls[0][0];
    callback({ credential: "google-cred-xyz" });
    expect(onGoogleLogin).toHaveBeenCalledWith("google-cred-xyz");
  });
});

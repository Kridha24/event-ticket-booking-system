import { afterEach, describe, expect, it, vi } from "vitest";
import { api } from "../api";

describe("Frontend auth client hardening", () => {
  afterEach(() => {
    vi.restoreAllMocks();
    localStorage.clear();
  });

  it("calls /api/auth/me, /api/auth/refresh, and /api/auth/logout with Bearer token", async () => {
    localStorage.setItem("token", "jwt-abc");
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({ email: "a@example.com", role: "user" }),
    });
    vi.stubGlobal("fetch", fetchMock);

    await api.me();
    expect(fetchMock.mock.calls[0][0]).toMatch(/\/api\/auth\/me$/);
    expect(fetchMock.mock.calls[0][1].headers.Authorization).toBe("Bearer jwt-abc");

    await api.refreshToken();
    expect(fetchMock.mock.calls[1][0]).toMatch(/\/api\/auth\/refresh$/);
    expect(fetchMock.mock.calls[1][1].method).toBe("POST");

    fetchMock.mockResolvedValueOnce({ ok: true, status: 204 });
    await api.logout();
    expect(fetchMock.mock.calls[2][0]).toMatch(/\/api\/auth\/logout$/);
    expect(fetchMock.mock.calls[2][1].method).toBe("POST");
  });

  it("clears token and dispatches auth-expired on 401", async () => {
    localStorage.setItem("token", "expired-jwt");
    const onExpired = vi.fn();
    window.addEventListener("auth-expired", onExpired);

    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: false,
        status: 401,
        json: async () => ({ detail: "Token revoked" }),
      })
    );

    await expect(api.me()).rejects.toThrow("Session expired");
    expect(localStorage.getItem("token")).toBeNull();
    expect(onExpired).toHaveBeenCalledTimes(1);
    window.removeEventListener("auth-expired", onExpired);
  });
});

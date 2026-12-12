import { useCallback, useEffect, useState } from "react";
import { api } from "../api";
import { TOKEN_KEY, parseJwt } from "../lib/auth";

/**
 * Manages JWT token state, decoded user claims, login/signup, profile updates,
 * and automatic 401 session-expiry handling.
 */
export function useAuth(showNotice, onLoginSuccess) {
  const [token, setToken] = useState(() => localStorage.getItem(TOKEN_KEY) || "");
  const [user, setUser] = useState(() => {
    const saved = localStorage.getItem(TOKEN_KEY);
    return saved ? parseJwt(saved) : null;
  });
  const [authMode, setAuthMode] = useState("login");
  const [authLoading, setAuthLoading] = useState(false);

  useEffect(() => {
    setUser(token ? parseJwt(token) : null);
  }, [token]);

  useEffect(() => {
    const onExpired = () => {
      setToken("");
      setAuthMode("login");
    };
    window.addEventListener("auth-expired", onExpired);
    return () => window.removeEventListener("auth-expired", onExpired);
  }, []);

  const handleAuthSubmit = useCallback(
    async (mode, form) => {
      setAuthLoading(true);
      try {
        if (mode === "signup") {
          await api.register(form);
          showNotice("success", "Account created! Signing you in...");
        }
        const res = await api.login({ email: form.email, password: form.password });
        localStorage.setItem(TOKEN_KEY, res.access_token);
        const decoded = parseJwt(res.access_token);
        setToken(res.access_token);
        onLoginSuccess?.(decoded);
        if (mode === "login") {
          showNotice("success", "Welcome back to StagePass!");
        }
      } catch (err) {
        showNotice("error", err.message);
      } finally {
        setAuthLoading(false);
      }
    },
    [showNotice, onLoginSuccess]
  );

  const handleGoogleLogin = useCallback(
    async (credential) => {
      setAuthLoading(true);
      try {
        const res = await api.googleLogin(credential);
        localStorage.setItem(TOKEN_KEY, res.access_token);
        const decoded = parseJwt(res.access_token);
        setToken(res.access_token);
        onLoginSuccess?.(decoded);
        showNotice("success", "Signed in with Google!");
      } catch (err) {
        showNotice("error", err.message);
      } finally {
        setAuthLoading(false);
      }
    },
    [showNotice, onLoginSuccess]
  );

  const handleUpdateProfile = useCallback(
    async (name) => {
      try {
        const res = await api.updateProfile({ name });
        localStorage.setItem(TOKEN_KEY, res.access_token);
        setToken(res.access_token);
        showNotice("success", "Profile updated!");
        return true;
      } catch (err) {
        showNotice("error", err.message);
        return false;
      }
    },
    [showNotice]
  );

  const handleLogout = useCallback(() => {
    if (localStorage.getItem(TOKEN_KEY)) {
      api.logout?.().catch(() => {});
    }
    localStorage.removeItem(TOKEN_KEY);
    setToken("");
    setAuthMode("login");
    showNotice("success", "Signed out.");
  }, [showNotice]);

  return {
    token,
    user,
    authMode,
    setAuthMode,
    authLoading,
    handleAuthSubmit,
    handleGoogleLogin,
    handleUpdateProfile,
    handleLogout,
  };
}

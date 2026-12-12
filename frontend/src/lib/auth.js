/** Client-side auth helpers. The server remains the source of truth. */

export const TOKEN_KEY = "token";

/** Returns true for privileged staff roles that can host/manage shows and scan passes. */
export function isStaffRole(user) {
  return user?.role === "admin" || user?.role === "organizer";
}

/**
 * Decode a JWT payload without verifying it (verification happens server-side).
 * Returns null and clears storage when the token is malformed or expired.
 */
export function parseJwt(token) {
  try {
    const payload = JSON.parse(atob(token.split(".")[1]));
    if (payload.exp && payload.exp * 1000 < Date.now()) {
      localStorage.removeItem(TOKEN_KEY);
      return null;
    }
    return payload;
  } catch {
    return null;
  }
}

/** Rough password strength meter used on the sign-up form. */
export function getPasswordStrength(pw) {
  if (!pw) return { score: 0, label: "", color: "#e2e8f0" };
  let score = 0;
  if (pw.length >= 6) score += 1;
  if (pw.length >= 8 && /[A-Z]/.test(pw)) score += 1;
  if (/[0-9]/.test(pw) && /[^A-Za-z0-9]/.test(pw)) score += 1;
  if (score <= 1) return { score: 35, label: "Weak", color: "#ef4444" };
  if (score === 2) return { score: 70, label: "Good", color: "#f59e0b" };
  return { score: 100, label: "Strong", color: "#10b981" };
}

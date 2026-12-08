import { PHONE_APP_PATH, VYNTEX_PHONE_PUBLIC_ORIGIN } from "@/lib/guest-menu-url.ts";

/** Canonical production site — used when reset emails must not point at localhost. */
export const VYNTEX_PUBLIC_APP_ORIGIN = VYNTEX_PHONE_PUBLIC_ORIGIN;

function isLocalDevHost(hostname: string): boolean {
  return hostname === "localhost" || hostname === "127.0.0.1" || hostname === "[::1]";
}

/**
 * Origin for auth email redirects. Localhost always maps to the public site so
 * password-reset / confirm emails never send clients to `http://localhost:…`.
 */
export function getPublicAppOrigin(): string {
  if (typeof window === "undefined") return VYNTEX_PUBLIC_APP_ORIGIN;
  if (isLocalDevHost(window.location.hostname)) return VYNTEX_PUBLIC_APP_ORIGIN;
  return window.location.origin.replace(/\/$/, "") || VYNTEX_PUBLIC_APP_ORIGIN;
}

/** Web SPA page where the user sets a new password after the recovery link. */
export function getWebPasswordResetRedirectTo(): string {
  return `${getPublicAppOrigin()}/update-password`;
}

/**
 * Phone shell entry. Supabase puts `?code=` on the document URL (no hash);
 * `PhoneAuthUrlGate` + PASSWORD_RECOVERY routing send the user to `#/update-password`.
 */
export function getPhonePasswordResetRedirectTo(): string {
  return `${getPublicAppOrigin()}${PHONE_APP_PATH}`;
}

/** Pick the redirect that matches the current shell (phone.html vs main app). */
export function getPasswordResetRedirectTo(): string {
  if (typeof window === "undefined") return getWebPasswordResetRedirectTo();
  const path = window.location.pathname.toLowerCase();
  if (path.endsWith("/phone.html") || path.endsWith("/phone") || path.endsWith("/phone/")) {
    return getPhonePasswordResetRedirectTo();
  }
  return getWebPasswordResetRedirectTo();
}

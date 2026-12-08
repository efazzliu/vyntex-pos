import { useEffect, useState } from "react";
import { useTheme } from "next-themes";
import { VYNTEX_APP_LOGO_SRC } from "@/lib/site-constants.ts";

/**
 * Marketing accent theme for public site pages (hero, pricing, plan comparison).
 *
 * Default is logo brand blue. The previous red/rose look is archived below and
 * wired in CSS as `html[data-marketing-theme="red"]` — restore any time without
 * rewriting pages.
 */

export type MarketingTheme = "brand" | "red";

export type MarketingAppearance = "light" | "dark" | "light-red" | "dark-red";

/** Product renders for the four public-site appearance modes. */
export const MARKETING_DEVICE_ART: Record<MarketingAppearance, string> = {
  light: "/marketing/register-devices-light.png",
  dark: "/marketing/register-devices-dark.png",
  "light-red": "/marketing/register-devices-light-red.png",
  "dark-red": "/marketing/register-devices-dark-red.png",
};

export const MARKETING_THEME_STORAGE_KEY = "vyntex.marketing.theme";

/**
 * Archived red marketing palette (Nov 2026).
 * Used when `data-marketing-theme="red"` is set on `<html>`.
 * Do not delete — we will need these again.
 */
export const RED_MARKETING_PALETTE = {
  accent: "#e11d48", // rose-600 — buttons, checks, highlights
  accentHover: "#be123c", // rose-700
  soft: "#fff1f2", // rose-50 — badges, soft fills
  muted: "#ffe4e6", // rose-100
  glow: "rgba(225, 29, 72, 0.1)",
  glowStrong: "rgba(225, 29, 72, 0.16)",
  /** Extra values that appeared in the red mock / earlier pages */
  deepRed: "#e10600",
  border: "#fb7185", // rose-400-ish borders on cards
  /**
   * Register-page red (option 3). Brighter than the rose accent.
   * Applied through `--mkt-accent` when `data-marketing-theme="red"`.
   */
  registerAccent: "#ff2d35",
  registerAccentHover: "#e10600",
  registerGlow: "rgba(255, 45, 53, 0.28)",
} as const;

export function getMarketingTheme(): MarketingTheme {
  if (typeof document === "undefined") return "brand";
  return document.documentElement.dataset.marketingTheme === "red" ? "red" : "brand";
}

/** Apply theme on `<html>`. Pass `"brand"` for logo colors; `"red"` restores the saved red look. */
export function setMarketingTheme(theme: MarketingTheme = "brand") {
  if (typeof document === "undefined") return;
  if (theme === "red") {
    document.documentElement.dataset.marketingTheme = "red";
    try {
      localStorage.setItem(MARKETING_THEME_STORAGE_KEY, "red");
    } catch {
      /* ignore */
    }
    return;
  }
  delete document.documentElement.dataset.marketingTheme;
  try {
    localStorage.removeItem(MARKETING_THEME_STORAGE_KEY);
  } catch {
    /* ignore */
  }
}

/** Light / dark from next-themes, red from the marketing dataset. */
export function useMarketingAppearance(): MarketingAppearance {
  const { resolvedTheme } = useTheme();
  const [red, setRed] = useState(false);

  useEffect(() => {
    const sync = () => setRed(getMarketingTheme() === "red");
    sync();
    const observer = new MutationObserver(sync);
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ["data-marketing-theme"] });
    return () => observer.disconnect();
  }, []);

  const dark = resolvedTheme === "dark";
  if (red && dark) return "dark-red";
  if (red) return "light-red";
  return dark ? "dark" : "light";
}

/** Red V mark for Light Red and Dark Red. Light and Dark keep the blue logo. */
export const VYNTEX_RED_LOGO_SRC = `${import.meta.env.BASE_URL}vyntex-logo-red.png`;

export function useMarketingLogoSrc(): string {
  const appearance = useMarketingAppearance();
  return appearance === "light-red" || appearance === "dark-red"
    ? VYNTEX_RED_LOGO_SRC
    : VYNTEX_APP_LOGO_SRC;
}

/** Restore a previously saved preference (call once at app boot if desired). */
export function applyStoredMarketingTheme() {
  if (typeof window === "undefined") return;
  try {
    if (localStorage.getItem(MARKETING_THEME_STORAGE_KEY) === "red") {
      document.documentElement.dataset.marketingTheme = "red";
    }
  } catch {
    /* ignore */
  }
}

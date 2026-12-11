/**
 * Site-wide platform admins (license owner / support).
 * Authorization comes from build-time VITE_PLATFORM_ADMIN_EMAILS and/or the
 * server-side platform_admin_emails table (via vyntex_is_platform_admin RPC).
 * Browser storage must never grant admin access.
 */
export type PlatformAdminRole = "full" | "operations" | "support" | "finance" | "viewer";
type PlatformAdminSource = "env" | "server";

export type PlatformAdminEntry = {
  email: string;
  role: PlatformAdminRole;
  source: PlatformAdminSource;
};

function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

export function parsePlatformAdminEmails(): Set<string> {
  const raw = (import.meta.env.VITE_PLATFORM_ADMIN_EMAILS as string | undefined) ?? "";
  return new Set(
    raw
      .split(",")
      .map((e) => normalizeEmail(e))
      .filter(Boolean),
  );
}

/** @deprecated Custom localStorage admins are no longer used for authorization. */
export function getCustomPlatformAdminEmails(): string[] {
  return [];
}

/** @deprecated No-op: admin membership is server/env only. */
export function addCustomPlatformAdminEmail(
  _email: string,
  _role: PlatformAdminRole = "support",
): void {}

/** @deprecated No-op: admin membership is server/env only. */
export function removeCustomPlatformAdminEmail(_email: string): void {}

/** @deprecated No-op: admin membership is server/env only. */
export function setCustomPlatformAdminRole(
  _email: string,
  _role: PlatformAdminRole,
): void {}

/**
 * Sync role from build-time env only. Server-confirmed admins are applied in
 * usePlatformAdmin via vyntex_is_platform_admin.
 */
export function getPlatformAdminRole(email: string | null | undefined): PlatformAdminRole | null {
  if (!email) return null;
  const normalized = normalizeEmail(email);
  const env = parsePlatformAdminEmails();
  if (env.has(normalized)) return "full";
  return null;
}

export function getAllPlatformAdminEmails(): string[] {
  return getAllPlatformAdmins().map((x) => x.email);
}

export function getAllPlatformAdmins(): PlatformAdminEntry[] {
  return Array.from(parsePlatformAdminEmails())
    .map((email) => ({ email, role: "full" as const, source: "env" as const }))
    .sort((a, b) => a.email.localeCompare(b.email));
}

export function isPlatformAdminEmail(email: string | null | undefined): boolean {
  return getPlatformAdminRole(email) !== null;
}

export function canAccessAdminPath(pathname: string, adminAccess: PlatformAdminRole | null): boolean {
  if (!adminAccess) return false;
  if (adminAccess === "full") return pathname.startsWith("/admin");

  const roleRoutes: Record<Exclude<PlatformAdminRole, "full">, string[]> = {
    operations: [
      "/admin",
      "/admin/businesses",
      "/admin/licenses",
      "/admin/branches",
      "/admin/subscriptions",
      "/admin/bookings",
      "/admin/users",
      "/admin/team",
      "/admin/staff-roles",
      "/admin/modules",
      "/admin/settings",
    ],
    support: [
      "/admin",
      "/admin/users",
      "/admin/team",
      "/admin/support",
      "/admin/contacts",
      "/admin/settings",
    ],
    finance: [
      "/admin",
      "/admin/users",
      "/admin/invoices",
      "/admin/subscriptions",
      "/admin/licenses",
      "/admin/reports",
      "/admin/settings",
    ],
    viewer: ["/admin", "/admin/settings"],
  };

  const allowed = roleRoutes[adminAccess] ?? ["/admin"];
  return allowed.some((base) =>
    base === "/admin" ? pathname === "/admin" : pathname.startsWith(base),
  );
}

export function canSeeAdminNavItem(
  href: string,
  adminAccess: PlatformAdminRole | null,
): boolean {
  return canAccessAdminPath(href, adminAccess);
}

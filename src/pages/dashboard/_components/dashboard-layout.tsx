import { useEffect, useState, type ReactNode } from "react";
import type { User } from "@supabase/supabase-js";
import { Link, Navigate, Outlet, useLocation, useNavigate } from "react-router-dom";
import { isAuthEmailVerified } from "@/lib/auth-email-verified.ts";
import { supabase } from "@/lib/supabase.ts";
import {
  clearDashboardRestaurantId,
  setDashboardRestaurantId,
} from "@/hooks/use-dashboard-restaurant.ts";
import {
  fetchAllRestaurantsOwnedBySession,
  type OwnedRestaurantRow,
} from "@/lib/supabase-pos/phone-pos-session.ts";
import { useUserRole } from "@/hooks/use-user-role.ts";
import { Button } from "@/components/ui/button.tsx";
import { Skeleton } from "@/components/ui/skeleton.tsx";
import { cn } from "@/lib/utils.ts";
import SetupForm from "./setup-form.tsx";
import { DashboardLocaleProvider, useDashboardLocale } from "./dashboard-locale-context.tsx";
import { DASHBOARD_HEADER_LEADING_ID, PortalAccountTools, PortalSearchProvider } from "./portal-chrome.tsx";
import { useDashboardRestaurant } from "@/hooks/use-dashboard-restaurant.ts";
import { dashboardDateLocale } from "@/lib/dashboard-i18n.ts";
import {
  LayoutDashboard,
  LayoutGrid,
  Menu,
  ChevronDown,
  ChevronLeft,
  Mail,
  MapPin,
  ShieldCheck,
  Sparkles,
  KeyRound,
  Users,
  Building2,
  MonitorSmartphone,
  CreditCard,
  ArrowRight,
  LifeBuoy,
  BookOpen,
  ReceiptText,
  Settings,
  LogOut,
  type LucideIcon,
} from "lucide-react";
import { toast } from "sonner";
import { VYNTEX_APP_LOGO_SRC } from "@/lib/site-constants.ts";
import { VYNTEX_RED_LOGO_SRC } from "@/lib/marketing-theme.ts";

type NavLocation = { pathname: string; search: string; hash: string };

type PortalNavItem = {
  i18nKey: string;
  icon: LucideIcon;
  to: (venueId?: string) => string;
  match: (loc: NavLocation) => boolean;
  venuesSubmenu?: boolean;
  /** Small progress label shown beside the item. */
  mark?: string;
};

const searchTab = (loc: NavLocation) => new URLSearchParams(loc.search).get("tab");

const portalNavSections: Array<{ i18nKey: string; items: PortalNavItem[] }> = [
  {
    i18nKey: "portal.nav_sec_main",
    items: [
      {
        i18nKey: "portal.nav_dashboard",
        icon: LayoutDashboard,
        to: () => "/dashboard/restaurant-pos",
        match: (loc) => loc.pathname === "/dashboard" || loc.pathname === "/dashboard/restaurant-pos",
        mark: "90%",
      },
      {
        i18nKey: "portal.nav_overview",
        icon: LayoutGrid,
        to: () => "/dashboard/overview",
        match: (loc) => loc.pathname.startsWith("/dashboard/overview"),
        mark: "FINAL",
      },
      {
        i18nKey: "portal.nav_venues",
        icon: MapPin,
        to: () => "/dashboard/business-settings",
        match: (loc) => loc.pathname.startsWith("/dashboard/business-settings") && searchTab(loc) !== "settings",
        venuesSubmenu: true,
        mark: "FINAL",
      },
      {
        i18nKey: "nav.devices",
        icon: MonitorSmartphone,
        to: () => "/dashboard/devices",
        match: (loc) => loc.pathname.startsWith("/dashboard/devices"),
        mark: "FINAL",
      },
      {
        i18nKey: "portal.nav_licenses_subs",
        icon: KeyRound,
        to: () => "/dashboard/licenses",
        match: (loc) => loc.pathname.startsWith("/dashboard/licenses"),
        mark: "FINAL",
      },
      {
        i18nKey: "nav.team",
        icon: Users,
        to: () => "/dashboard/team-access",
        match: (loc) => loc.pathname.startsWith("/dashboard/team-access"),
        mark: "FINAL",
      },
    ],
  },
  {
    i18nKey: "portal.nav_sec_finance",
    items: [
      {
        i18nKey: "portal.nav_billing_invoices",
        icon: CreditCard,
        to: () => "/dashboard/settings?tab=billing",
        match: (loc) =>
          loc.pathname.startsWith("/dashboard/billing") ||
          (loc.pathname === "/dashboard/settings" && searchTab(loc) === "billing" && loc.hash !== "#payment-method"),
        mark: "Need Repair",
      },
      {
        i18nKey: "portal.nav_company",
        icon: Building2,
        to: (venueId) => (venueId ? `/dashboard/business-settings/${venueId}?tab=settings` : "/dashboard/business-settings"),
        match: (loc) => loc.pathname.startsWith("/dashboard/business-settings/") && searchTab(loc) === "settings",
        mark: "FINAL",
      },
      {
        i18nKey: "portal.nav_payment_methods",
        icon: ReceiptText,
        to: () => "/dashboard/settings?tab=billing#payment-method",
        match: (loc) => loc.pathname === "/dashboard/settings" && loc.hash === "#payment-method",
        mark: "Need Repair",
      },
    ],
  },
  {
    i18nKey: "portal.nav_sec_help",
    items: [
      {
        i18nKey: "portal.nav_support_tickets",
        icon: LifeBuoy,
        to: () => "/dashboard/support",
        match: (loc) => loc.pathname.startsWith("/dashboard/support"),
        mark: "Need Repair",
      },
      {
        i18nKey: "portal.nav_resources",
        icon: BookOpen,
        to: () => "/dashboard/downloads",
        match: (loc) => loc.pathname.startsWith("/dashboard/downloads"),
        mark: "Need Repair",
      },
      {
        i18nKey: "portal.nav_account_settings",
        icon: Settings,
        to: () => "/dashboard/settings",
        match: (loc) => loc.pathname === "/dashboard/settings" && searchTab(loc) !== "billing",
        mark: "Need Repair",
      },
    ],
  },
];

function NavMark({ mark, active }: { mark?: string; active: boolean }) {
  if (!mark) return null;
  const done = mark === "FINAL";
  const partial = mark.endsWith("%");
  return (
    <span
      className={cn(
        "shrink-0 text-[9px] font-bold uppercase leading-none tracking-wide",
        active ? "text-white/80" : done ? "text-emerald-600" : partial ? "text-amber-600" : "text-rose-500",
      )}
    >
      {mark}
    </span>
  );
}

function portalPlanName(plan: string | null | undefined, label: (key: string) => string) {
  const id = (plan ?? "").toLowerCase();
  if (id === "professional" || id === "pro") return "VyntexPOS Pro";
  if (id === "enterprise") return `VyntexPOS ${label("plan.enterprise")}`;
  if (id === "starter") return `VyntexPOS ${label("plan.starter")}`;
  if (!id) return "VyntexPOS";
  return `VyntexPOS ${plan}`;
}

function DashboardSidebar({
  collapsed,
  onToggle,
  mobile,
  licenseActive,
  isAdmin,
  hasVenue,
  plan,
  licenseExpiry,
  venueId,
}: {
  collapsed: boolean;
  onToggle: () => void;
  mobile?: boolean;
  licenseActive?: boolean;
  isAdmin?: boolean;
  hasVenue?: boolean;
  plan?: string | null;
  licenseExpiry?: string | null;
  venueId?: string;
}) {
  const location = useLocation();
  const navigate = useNavigate();
  const { t, lang } = useDashboardLocale();
  const [ownedVenues, setOwnedVenues] = useState<OwnedRestaurantRow[]>([]);
  const onVenuesPage = location.pathname.startsWith("/dashboard/business-settings");
  const [venuesOpen, setVenuesOpen] = useState(onVenuesPage);

  useEffect(() => {
    let cancelled = false;
    void fetchAllRestaurantsOwnedBySession()
      .then((rows) => !cancelled && setOwnedVenues(rows))
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (onVenuesPage) setVenuesOpen(true);
  }, [onVenuesPage]);

  const signOut = () => {
    void (async () => {
      clearDashboardRestaurantId();
      await supabase.auth.signOut();
      navigate("/login", { replace: true });
    })();
  };

  const expiryLabel =
    licenseExpiry && Number.isFinite(new Date(licenseExpiry).getTime())
      ? new Date(licenseExpiry).toLocaleDateString(dashboardDateLocale(lang), {
          day: "numeric",
          month: "short",
          year: "numeric",
        })
      : null;

  return (
    <aside
      className={cn(
        "relative flex h-full flex-col border-r border-slate-200/80 bg-white text-slate-800",
        mobile ? "w-full" : collapsed ? "w-[88px]" : "w-[248px]",
      )}
    >
      <div className={cn("flex items-center gap-2.5 px-4 pb-3 pt-5", collapsed && "justify-between gap-1 px-2")}>
        {collapsed && !mobile ? (
          <>
            <button
              type="button"
              onClick={onToggle}
              className="flex size-9 shrink-0 items-center justify-center"
              aria-label={t("nav.menu_aria")}
              title={t("nav.menu_aria")}
            >
              <img src={VYNTEX_RED_LOGO_SRC} alt="" className="size-9 object-contain" />
            </button>
            <button
              type="button"
              onClick={onToggle}
              className="flex size-6 shrink-0 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-500 shadow-sm hover:text-[#ef2436]"
              aria-label={t("nav.menu_aria")}
              title={t("nav.menu_aria")}
            >
              <ChevronLeft className="size-3.5 rotate-180" />
            </button>
          </>
        ) : (
        <Link to="/dashboard/restaurant-pos" className="flex min-w-0 items-center gap-2.5">
          <img src={VYNTEX_RED_LOGO_SRC} alt="" className="size-9 shrink-0 object-contain" />
          {!collapsed ? (
            <span className="min-w-0">
              <span className="block truncate text-[15px] font-bold leading-tight text-slate-900">
                VyntexPOS
              </span>
              <span className="block truncate text-[11px] font-medium text-slate-400">
                {t("portal.customer")}
              </span>
            </span>
          ) : null}
        </Link>
        )}
        {!mobile && !collapsed ? (
          <button
            type="button"
            onClick={onToggle}
            className="ml-auto hidden rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700 lg:inline-flex"
            aria-label={t("nav.menu_aria")}
          >
            <ChevronLeft className="size-4" />
          </button>
        ) : null}
      </div>

      <nav className="modern-scrollbar flex-1 overflow-y-auto px-3 py-2">
        {portalNavSections.map((section, sectionIndex) => (
          <div
            key={section.i18nKey}
            className={cn(sectionIndex > 0 && "mt-3 border-t border-slate-100 pt-3")}
          >
            {!collapsed ? (
              <p className="px-3 pb-1.5 text-[10.5px] font-semibold uppercase tracking-[0.12em] text-slate-400">
                {t(section.i18nKey)}
              </p>
            ) : null}
            <div className="space-y-0.5">
              {section.items.map((item) => {
                const active = item.match(location);
                const to = item.to(venueId);
                const rowClass = cn(
                  "flex items-center rounded-xl text-[13.5px] font-medium transition-colors",
                  active
                    ? "bg-[#ef2436] text-white shadow-[0_10px_18px_-12px_rgba(239,36,54,0.95)]"
                    : "text-slate-500 hover:bg-slate-50 hover:text-slate-800",
                );
                if (item.venuesSubmenu && !collapsed) {
                  return (
                    <div key={item.i18nKey}>
                      <div className={rowClass}>
                        <Link to={to} className="flex min-w-0 flex-1 items-center gap-3 px-3 py-2.5">
                          <item.icon className="size-[18px] shrink-0" strokeWidth={1.8} />
                          <span className="min-w-0 flex-1 truncate">{t(item.i18nKey)}</span>
                          <NavMark mark={item.mark} active={active} />
                        </Link>
                        <button
                          type="button"
                          onClick={() => setVenuesOpen((open) => !open)}
                          aria-expanded={venuesOpen}
                          aria-label={t(item.i18nKey)}
                          className="mr-1.5 flex size-7 shrink-0 items-center justify-center rounded-lg"
                        >
                          <ChevronDown
                            className={cn(
                              "size-3.5 transition-transform",
                              venuesOpen && "rotate-180",
                              active ? "text-white/80" : "text-slate-300",
                            )}
                          />
                        </button>
                      </div>
                      {venuesOpen ? (
                        <ul className="mt-1 space-y-0.5 pl-5">
                          {[{ id: "", name: t("portal.nav_all_venues") }, ...ownedVenues].map((venue) => {
                            const subActive = venue.id
                              ? location.pathname === `/dashboard/business-settings/${venue.id}`
                              : location.pathname === "/dashboard/business-settings";
                            return (
                              <li key={venue.id || "all"}>
                                <button
                                  type="button"
                                  onClick={() => {
                                    if (venue.id) {
                                      setDashboardRestaurantId(venue.id);
                                      navigate(`/dashboard/business-settings/${venue.id}`);
                                    } else {
                                      navigate("/dashboard/business-settings");
                                    }
                                    if (mobile) onToggle();
                                  }}
                                  className={cn(
                                    "flex w-full items-center gap-2.5 rounded-lg px-3 py-1.5 text-left text-[12.5px] transition-colors",
                                    subActive
                                      ? "bg-rose-50 font-semibold text-slate-900"
                                      : "text-slate-600 hover:bg-slate-50 hover:text-slate-900",
                                  )}
                                >
                                  <span className="size-1.5 shrink-0 rounded-full bg-[#ef2436]" />
                                  <span className="truncate">{venue.name}</span>
                                </button>
                              </li>
                            );
                          })}
                        </ul>
                      ) : null}
                    </div>
                  );
                }
                return (
                  <Link
                    key={item.i18nKey}
                    to={to}
                    title={collapsed ? `${t(item.i18nKey)}${item.mark ? ` · ${item.mark}` : ""}` : undefined}
                    className={cn(rowClass, "gap-2.5 px-3 py-2.5", collapsed && "justify-center px-0")}
                  >
                    <item.icon className="size-[18px] shrink-0" strokeWidth={1.8} />
                    {!collapsed ? (
                      <>
                        <span className="min-w-0 flex-1 truncate">{t(item.i18nKey)}</span>
                        <NavMark mark={item.mark} active={active} />
                      </>
                    ) : null}
                  </Link>
                );
              })}
            </div>
          </div>
        ))}
        <div className="mt-3 border-t border-slate-100 pt-3">
          <button
            type="button"
            onClick={signOut}
            title={collapsed ? t("portal.nav_logout") : undefined}
            className={cn(
              "flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-[13.5px] font-medium text-slate-500 transition-colors hover:bg-rose-50 hover:text-[#ef2436]",
              collapsed && "justify-center px-0",
            )}
          >
            <LogOut className="size-[18px] shrink-0" strokeWidth={1.8} />
            {!collapsed ? <span className="truncate">{t("portal.nav_logout")}</span> : null}
          </button>
        </div>
      </nav>

      {isAdmin ? (
        <div className="px-3 pb-1">
          <Link
            to="/admin"
            state={{ from: "/dashboard/settings" }}
            title={collapsed ? t("nav.admin_panel") : undefined}
            className={cn(
              "flex items-center gap-3 rounded-xl px-3 py-2 text-[13px] font-medium text-[#ef2436] hover:bg-rose-50",
              collapsed && "justify-center px-0",
            )}
          >
            <ShieldCheck className="size-4 shrink-0" />
            {!collapsed ? t("nav.admin_panel") : null}
          </Link>
        </div>
      ) : null}

      {!collapsed ? (
        <div className="m-3 rounded-2xl border border-slate-100 bg-white p-3.5 shadow-[0_10px_28px_-18px_rgba(15,23,42,0.35)]">
          <div className="flex items-center gap-2.5">
            <img src={VYNTEX_RED_LOGO_SRC} alt="" className="size-9 shrink-0 object-contain" />
            <div className="min-w-0">
              <p className="truncate text-[13px] font-semibold text-slate-900">
                {portalPlanName(plan, t)}
              </p>
              <p className={cn("mt-0.5 flex items-center gap-1.5 text-[11px] font-medium", hasVenue && licenseActive ? "text-emerald-600" : "text-slate-400")}>
                <span className={cn("size-1.5 rounded-full", hasVenue && licenseActive ? "bg-emerald-500" : "bg-slate-300")} />
                {hasVenue && licenseActive ? t("portal.subscription_active") : t("portal.subscription_inactive")}
              </p>
            </div>
          </div>
          {expiryLabel ? (
            <p className="mt-3 text-[11px] text-slate-400">
              {t("portal.until")}: <span className="font-semibold text-slate-700">{expiryLabel}</span>
            </p>
          ) : null}
          <Link
            to={hasVenue ? "/dashboard/billing" : "/dashboard/get-started"}
            className="mt-3 inline-flex h-9 w-full items-center justify-center gap-1 rounded-xl bg-[#ef2436] text-[12px] font-semibold text-white shadow-[0_8px_16px_-10px_rgba(239,36,54,0.9)] hover:bg-[#d31028]"
          >
            {t("portal.manage_subscription")}
            <ArrowRight className="size-3.5" />
          </Link>
        </div>
      ) : null}
    </aside>
  );
}

/**
 * Check if license is expired by comparing the expiry date string to now.
 */
function isLicenseExpired(
  licenseStatus: string,
  licenseExpiry: string
): boolean {
  if (licenseStatus === "expired" || licenseStatus === "suspended") return true;
  return new Date(licenseExpiry) < new Date();
}

function DashboardShell({
  children,
  sidebarCollapsed,
  onToggleSidebar,
  mobileOpen,
  onMobileOpenChange,
  licenseActive,
  isAdmin,
  expiredBanner,
  hasVenue,
  plan,
  licenseExpiry,
  venueId,
}: {
  children: ReactNode;
  sidebarCollapsed: boolean;
  onToggleSidebar: () => void;
  mobileOpen: boolean;
  onMobileOpenChange: (open: boolean) => void;
  licenseActive?: boolean;
  isAdmin?: boolean;
  expiredBanner?: ReactNode;
  hasVenue?: boolean;
  plan?: string | null;
  licenseExpiry?: string | null;
  venueId?: string;
}) {
  const { t } = useDashboardLocale();

  useEffect(() => {
    document.documentElement.classList.add("dashboard-locked");
    return () => document.documentElement.classList.remove("dashboard-locked");
  }, []);

  const iconBtn =
    "inline-flex size-9 shrink-0 items-center justify-center rounded-xl text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400/40 dark:text-sky-200/75 dark:hover:bg-white/[0.06] dark:hover:text-white";

  return (
    <div className="client-dashboard-shell fixed inset-0 flex h-dvh max-h-dvh overflow-hidden overscroll-none bg-[#f4f6fb] text-slate-900">
      <div className="hidden md:block shrink-0">
        <DashboardSidebar
          collapsed={sidebarCollapsed}
          onToggle={onToggleSidebar}
          licenseActive={licenseActive}
          isAdmin={isAdmin}
          hasVenue={hasVenue}
          plan={plan}
          licenseExpiry={licenseExpiry}
          venueId={venueId}
        />
      </div>

      {mobileOpen ? (
        <div className="fixed inset-0 z-50 md:hidden">
          <div
            className="absolute inset-0 bg-black/60"
            onClick={() => onMobileOpenChange(false)}
          />
          <div className="relative h-full w-72 border-r border-sky-500/20 shadow-[8px_0_40px_-10px_rgba(0,0,0,0.5)]">
            <DashboardSidebar
              collapsed={false}
              onToggle={() => onMobileOpenChange(false)}
              mobile
              licenseActive={licenseActive}
              isAdmin={isAdmin}
              hasVenue={hasVenue}
              plan={plan}
              licenseExpiry={licenseExpiry}
              venueId={venueId}
            />
          </div>
        </div>
      ) : null}

      <PortalSearchProvider>
      <div className="relative flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden">
        <header className="z-30 flex shrink-0 flex-col gap-2 border-b border-slate-200/70 bg-white px-3 pt-[max(0.5rem,env(safe-area-inset-top))] pb-2.5 md:flex-row md:items-center md:justify-end md:px-6 md:py-3">
          <div className="flex items-center gap-0.5 md:hidden">
            <button
              type="button"
              onClick={() => onMobileOpenChange(true)}
              className={cn(iconBtn, "-ml-0.5")}
              aria-label={t("nav.menu_aria")}
            >
              <Menu className="size-5" />
            </button>
            <Link
              to="/dashboard/restaurant-pos"
              className={cn(iconBtn, "p-0")}
              title={t("layout.brand")}
              aria-label={t("layout.brand")}
            >
              <img src={VYNTEX_APP_LOGO_SRC} alt="" className="h-7 w-7 rounded-lg" />
            </Link>
          </div>
          <div id={DASHBOARD_HEADER_LEADING_ID} className="min-w-0 flex-1 empty:hidden md:mr-auto" />
          <PortalAccountTools className="w-full md:w-auto" />
        </header>

        <main className="modern-scrollbar relative min-h-0 min-w-0 w-full max-w-full flex-1 overflow-x-hidden overflow-y-auto overscroll-y-contain bg-transparent">
          {expiredBanner}
          {children}
        </main>
      </div>
      </PortalSearchProvider>
    </div>
  );
}

function DashboardContent() {
  const { t } = useDashboardLocale();
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [authLoading, setAuthLoading] = useState(true);
  const [hasVerifiedEmail, setHasVerifiedEmail] = useState(false);
  const [authUser, setAuthUser] = useState<User | null>(null);
  const location = useLocation();
  const navigate = useNavigate();
  const { restaurant, refresh: refreshDashboardRestaurant } = useDashboardRestaurant();
  const { isAdmin } = useUserRole();

  /*
   * After license setup, localStorage is updated but this layout keeps the pre-setup
   * hook state (restaurant === null) unless we refetch when the route changes.
   */
  useEffect(() => {
    void refreshDashboardRestaurant();
  }, [location.pathname, refreshDashboardRestaurant]);

  useEffect(() => {
    const reduced =
      typeof window !== "undefined" &&
      localStorage.getItem("vyntex.dashboard.reducedMotion") === "1";
    document.documentElement.toggleAttribute("data-dashboard-reduced-motion", reduced);
  }, []);

  useEffect(() => {
    let mounted = true;

    const loadUser = async () => {
      const { data } = await supabase.auth.getUser();
      if (!mounted) return;
      setAuthUser(data.user ?? null);
      setHasVerifiedEmail(isAuthEmailVerified(data.user));
      setAuthLoading(false);
    };

    loadUser();

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      setAuthUser(session?.user ?? null);
      setHasVerifiedEmail(isAuthEmailVerified(session?.user));
    });

    return () => {
      mounted = false;
      subscription.unsubscribe();
    };
  }, []);

  // Close mobile sidebar on route change
  const currentPath = location.pathname;
  const [prevPath, setPrevPath] = useState(currentPath);
  if (currentPath !== prevPath) {
    setPrevPath(currentPath);
    setMobileOpen(false);
  }

  // Loading state
  if (restaurant === undefined) {
    return (
      <div className="flex h-dvh items-center justify-center bg-[#02040a]">
        <div className="flex flex-col items-center gap-4">
          <img
            src={VYNTEX_APP_LOGO_SRC}
            alt={t("layout.brand")}
            className="h-12 w-12 animate-pulse"
          />
          <Skeleton className="h-4 w-40 rounded-md bg-sky-500/10" />
        </div>
      </div>
    );
  }

  // No restaurant - show setup
  if (restaurant === null) {
    if (authLoading) {
      return (
        <div className="flex h-dvh items-center justify-center bg-[#02040a]">
          <div className="flex flex-col items-center gap-4">
            <img
              src={VYNTEX_APP_LOGO_SRC}
              alt={t("layout.brand")}
              className="h-12 w-12 animate-pulse"
            />
            <Skeleton className="h-4 w-40 rounded-md bg-sky-500/10" />
          </div>
        </div>
      );
    }

    if (!hasVerifiedEmail) {
      if (authUser?.email) {
        return (
          <div className="flex h-dvh items-center justify-center bg-background px-4">
            <div className="w-full max-w-xl rounded-2xl border border-border bg-card p-8 text-center">
              <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-xl bg-amber-500/10">
                <Mail className="size-6 text-amber-600 dark:text-amber-400" />
              </div>
              <h1 className="text-2xl font-bold text-foreground">
                Verify your email
              </h1>
              <p className="mt-2 text-sm text-muted-foreground">
                We sent a link to{" "}
                <span className="font-medium text-foreground">{authUser.email}</span>.
                Open it to activate your account, then return here.
              </p>
              <div className="mt-6 flex flex-col justify-center gap-3 sm:flex-row">
                <Button
                  variant="outline"
                  className="w-full sm:w-auto"
                  onClick={async () => {
                    const { error } = await supabase.auth.resend({
                      type: "signup",
                      email: authUser.email!,
                    });
                    if (error) {
                      toast.error(error.message);
                      return;
                    }
                    toast.success("Verification email sent again.");
                  }}
                >
                  Resend email
                </Button>
                <Button
                  className="w-full sm:w-auto"
                  variant="secondary"
                  onClick={async () => {
                    await supabase.auth.signOut();
                    navigate("/login", { replace: true });
                  }}
                >
                  Use a different account
                </Button>
              </div>
            </div>
          </div>
        );
      }

      return (
        <div className="flex h-dvh items-center justify-center bg-background px-4">
          <div className="w-full max-w-xl rounded-2xl border border-border bg-card p-8 text-center">
            <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-xl bg-gradient-to-br from-brand/10 to-brand-accent/10">
              <Sparkles className="size-6 text-primary" />
            </div>
            <h1 className="text-2xl font-bold text-foreground">
              Create your account first
            </h1>
            <p className="mt-2 text-sm text-muted-foreground">
              Register with name, email and password, then verify your email to
              continue.
            </p>
            <div className="mt-6 flex flex-col justify-center gap-3 sm:flex-row">
              <Link to="/register">
                <Button className="w-full sm:w-auto">Register</Button>
              </Link>
              <Link to="/login">
                <Button variant="outline" className="w-full sm:w-auto">
                  Login
                </Button>
              </Link>
            </div>
          </div>
        </div>
      );
    }

    if (location.pathname === "/dashboard/get-started") {
      return (
        <DashboardShell
          sidebarCollapsed={sidebarCollapsed}
          onToggleSidebar={() => setSidebarCollapsed(!sidebarCollapsed)}
          mobileOpen={mobileOpen}
          onMobileOpenChange={setMobileOpen}
          licenseActive
          isAdmin={isAdmin}
        >
          <SetupForm />
        </DashboardShell>
      );
    }

    return (
      <DashboardShell
        sidebarCollapsed={sidebarCollapsed}
        onToggleSidebar={() => setSidebarCollapsed(!sidebarCollapsed)}
        mobileOpen={mobileOpen}
        onMobileOpenChange={setMobileOpen}
        licenseActive
        isAdmin={isAdmin}
      >
        <Outlet />
      </DashboardShell>
    );
  }

  const expired = isLicenseExpired(
    restaurant.licenseStatus,
    restaurant.licenseExpiry
  );

  return (
    <DashboardShell
      sidebarCollapsed={sidebarCollapsed}
      onToggleSidebar={() => setSidebarCollapsed(!sidebarCollapsed)}
      mobileOpen={mobileOpen}
      onMobileOpenChange={setMobileOpen}
      licenseActive={!expired}
      isAdmin={isAdmin}
      hasVenue
      plan={restaurant.plan}
      licenseExpiry={restaurant.licenseExpiry}
      venueId={restaurant.id}
    >
      <Outlet />
    </DashboardShell>
  );
}

export default function DashboardLayout() {
  return (
    <DashboardLocaleProvider>
      <DashboardContent />
    </DashboardLocaleProvider>
  );
}

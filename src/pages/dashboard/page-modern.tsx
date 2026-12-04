import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { toast } from "sonner";
import { Button } from "@/components/ui/button.tsx";
import { Skeleton } from "@/components/ui/skeleton.tsx";
import { cn } from "@/lib/utils.ts";
import {
  setDashboardRestaurantId,
  useDashboardRestaurant,
} from "@/hooks/use-dashboard-restaurant.ts";
import { useDashboardLocale } from "@/pages/dashboard/_components/dashboard-locale-context.tsx";
import { dashboardDateLocale } from "@/lib/dashboard-i18n.ts";
import {
  fetchDashboardAccountOverview,
  fetchDashboardRecentActivity,
  type DashboardAccountOverview,
  type DashboardActivityItem,
} from "@/lib/dashboard-overview-data.ts";
import { fetchAllRestaurantsOwnedBySession } from "@/lib/supabase-pos/phone-pos-session.ts";
import { useUserRole } from "@/hooks/use-user-role.ts";
import {
  triggerInstallerDownload,
  windowsInstallerArm64Href,
  windowsInstallerX64Href,
} from "@/lib/installer-download-urls.ts";
import {
  APP_VERSION_LABEL,
  formattedInstallerMtime,
  formatInstallerDisplayFromIso,
  VYNTEX_APP_LOGO_SRC,
} from "@/lib/site-constants.ts";
import { useLiveBuildMeta } from "@/hooks/use-live-build-meta.ts";
import { checkVyntexServices } from "@/lib/system-status.ts";
import type { LucideIcon } from "lucide-react";
import {
  ArrowRight,
  Bell,
  Building2,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Download,
  HardDriveDownload,
  Home,
  Layers,
  Monitor,
  Package,
  Plus,
  Search,
  Settings,
  Calendar,
  Shield,
  Smartphone,
  Users,
} from "lucide-react";

function formatDate(iso: string, locale: string) {
  return new Date(iso).toLocaleDateString(locale, {
    year: "numeric",
    month: "long",
    day: "numeric",
  });
}

function formatDateTime(iso: string, locale: string) {
  const d = new Date(iso);
  if (!Number.isFinite(d.getTime())) return "";
  return d.toLocaleString(locale, {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function daysUntil(iso: string) {
  const diff = new Date(iso).getTime() - Date.now();
  return Math.max(0, Math.ceil(diff / (1000 * 60 * 60 * 24)));
}

function initialsFromName(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return "AD";
  return parts
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? "")
    .join("");
}

const shell = "w-full min-w-0 px-4 pb-12 pt-16 sm:px-6 md:px-8 lg:px-10";

const card =
  "rounded-[1.35rem] border border-slate-200/80 bg-white shadow-[0_14px_40px_-24px_rgba(15,23,42,0.45)]";

function HeroLaptop() {
  return (
    <div className="relative mx-auto w-full max-w-[26rem]">
      {/* Soft blue waves behind the laptop — matches mockup card art */}
      <svg
        className="pointer-events-none absolute -right-6 -top-8 h-[120%] w-[120%] text-[#7eb6ff]/45"
        viewBox="0 0 420 280"
        fill="none"
        aria-hidden
      >
        <path
          d="M20 180C70 110 130 80 200 95C270 110 310 70 400 40"
          stroke="currentColor"
          strokeWidth="28"
          strokeLinecap="round"
          opacity="0.55"
        />
        <path
          d="M10 220C80 160 140 140 210 155C280 170 330 130 410 90"
          stroke="currentColor"
          strokeWidth="22"
          strokeLinecap="round"
          opacity="0.4"
        />
        <path
          d="M40 250C100 200 160 185 230 195C300 205 350 175 420 140"
          stroke="#93c5fd"
          strokeWidth="16"
          strokeLinecap="round"
          opacity="0.35"
        />
      </svg>

      <div className="relative mx-auto w-[86%]" style={{ perspective: "1100px" }}>
        <div
          className="overflow-hidden rounded-[1.05rem] border border-slate-300/90 bg-slate-800 shadow-[0_28px_55px_-22px_rgba(15,23,42,0.55)] ring-1 ring-white/40"
          style={{ transform: "rotateX(4deg) rotateY(-4deg)" }}
        >
          <div className="flex items-center justify-center bg-gradient-to-br from-[#1d5ff0] via-[#2b6cf5] to-[#38bdf8] px-6 py-11 sm:py-12">
            <div className="flex flex-col items-center text-center text-white">
              <img
                src={VYNTEX_APP_LOGO_SRC}
                alt=""
                className="size-14 rounded-2xl bg-white/20 p-2 shadow-lg shadow-black/15 sm:size-16"
              />
              <p className="mt-3 text-lg font-bold tracking-tight sm:text-xl">VyntexPOS</p>
            </div>
          </div>
        </div>
        <div
          className="relative mx-auto -mt-px h-3 w-[104%] rounded-b-[0.85rem] bg-gradient-to-b from-slate-200 via-slate-300 to-slate-400 shadow-[0_10px_20px_-8px_rgba(15,23,42,0.45)]"
          style={{ transform: "rotateX(4deg) rotateY(-4deg)" }}
        />
        <div className="mx-auto mt-0.5 h-1.5 w-[40%] rounded-b-md bg-slate-400/85" />
      </div>
    </div>
  );
}

function StatCard({
  label,
  value,
  subtitle,
  icon: Icon,
  badge,
  progress,
  badgeOnly,
}: {
  label: string;
  value: string;
  subtitle?: string;
  icon: LucideIcon;
  badge?: string;
  progress?: number;
  /** When true, show the badge as the primary value (license card in mockup). */
  badgeOnly?: boolean;
}) {
  return (
    <div
      className={cn(
        card,
        "flex min-h-[118px] flex-col justify-between gap-3 p-4 ring-1 ring-slate-100/80",
      )}
    >
      <div className="flex items-start gap-3">
        <span className="flex size-10 shrink-0 items-center justify-center rounded-2xl bg-[#eef4ff] text-[#1d5ff0]">
          <Icon className="size-5" strokeWidth={1.6} />
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-[10px] font-semibold uppercase leading-snug tracking-[0.06em] text-slate-400">
            {label}
          </p>
          {badgeOnly && badge ? (
            <div className="mt-2">
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-1 text-[11px] font-semibold text-emerald-700 ring-1 ring-emerald-200/80">
                <CheckCircle2 className="size-3.5" />
                {badge}
              </span>
            </div>
          ) : (
            <>
              <p className="mt-1.5 truncate text-[1.35rem] font-bold leading-none tracking-tight text-slate-900">
                {value}
              </p>
              {badge ? (
                <span className="mt-2 inline-flex w-fit items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-700 ring-1 ring-emerald-200/80">
                  <CheckCircle2 className="size-3" />
                  {badge}
                </span>
              ) : null}
            </>
          )}
          {subtitle ? (
            <p className="mt-1.5 truncate text-[11px] text-slate-400">{subtitle}</p>
          ) : null}
        </div>
      </div>
      {typeof progress === "number" ? (
        <div className="h-1.5 overflow-hidden rounded-full bg-slate-100">
          <div
            className="h-full rounded-full bg-gradient-to-r from-[#1d5ff0] to-[#38bdf8]"
            style={{ width: `${Math.max(0, Math.min(100, progress))}%` }}
          />
        </div>
      ) : null}
    </div>
  );
}

export default function DashboardOverviewModern() {
  const { restaurant, refresh } = useDashboardRestaurant();
  const { user } = useUserRole();
  const { t, lang } = useDashboardLocale();
  const [installTab, setInstallTab] = useState<"windows" | "mac" | "android">("windows");
  const [activity, setActivity] = useState<DashboardActivityItem[]>([]);
  const [account, setAccount] = useState<DashboardAccountOverview | null>(null);
  const [systemOk, setSystemOk] = useState<boolean | null>(null);
  const [degradedCount, setDegradedCount] = useState(0);
  const live = useLiveBuildMeta();
  const versionLabel = live?.appVersion ?? APP_VERSION_LABEL;
  const installerFileMtime =
    formatInstallerDisplayFromIso(live?.installerUpdatedAt) ??
    formattedInstallerMtime();
  const installerUrlX64 = windowsInstallerX64Href(versionLabel);
  const installerUrlArm64 = windowsInstallerArm64Href(versionLabel);
  const dateLocale = dashboardDateLocale(lang);
  const displayName = user?.name?.trim() || user?.email || t("overview.welcome_user");
  const initials = initialsFromName(displayName);
  const activeVenueName = restaurant?.name ?? t("overview.no_venue_yet");
  const licenseActive = restaurant?.licenseStatus === "active";
  const daysLeft = restaurant?.licenseExpiry ? daysUntil(restaurant.licenseExpiry) : null;

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      const owned = await fetchAllRestaurantsOwnedBySession();
      if (cancelled) return;
      const overview = await fetchDashboardAccountOverview(owned);
      if (cancelled) return;
      setAccount(overview);

      const activeId = restaurant?.id ?? owned[0]?.id;
      if (activeId) {
        const logs = await fetchDashboardRecentActivity(activeId, 5);
        if (!cancelled) setActivity(logs);
      } else if (!cancelled) {
        setActivity([]);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [restaurant?.id]);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      try {
        const services = await checkVyntexServices();
        if (cancelled) return;
        const bad = services.filter((s) => !s.operational).length;
        setDegradedCount(bad);
        setSystemOk(bad === 0);
      } catch {
        if (!cancelled) {
          setSystemOk(null);
          setDegradedCount(0);
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const openInstallerDownload = (url: string, arch: "x64" | "arm64") => {
    triggerInstallerDownload(url, arch, versionLabel);
    toast.success(t("toast.download_started"));
  };

  const selectVenue = async (id: string) => {
    setDashboardRestaurantId(id);
    await refresh();
  };

  const osLabel =
    installTab === "windows"
      ? t("install.tab_windows")
      : installTab === "mac"
        ? t("install.tab_mac")
        : t("install.tab_android");

  const deviceCount = account?.deviceCount ?? restaurant?.registeredDeviceIds.length ?? 0;
  const maxDevices = account?.maxDevices || restaurant?.maxTerminals || 0;
  const deviceProgress = maxDevices > 0 ? (deviceCount / maxDevices) * 100 : 0;

  if (restaurant === undefined) {
    return (
      <div className={cn(shell, "space-y-4")}>
        <Skeleton className="h-12 w-80 rounded-2xl" />
        <Skeleton className="h-40 w-full rounded-[1.5rem]" />
        <div className="grid gap-3 sm:grid-cols-3 xl:grid-cols-6">
          {Array.from({ length: 6 }).map((_, i) => (
            <Skeleton key={i} className="h-28 rounded-[1.35rem]" />
          ))}
        </div>
      </div>
    );
  }

  return (
    <div data-dashboard-overview className="min-h-full w-full bg-[#f6f8fc] text-slate-900">
      <div className={shell}>
        {/* Top bar */}
        <div className="mb-6 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              className="inline-flex items-center gap-2 rounded-2xl border border-slate-200/80 bg-white px-3.5 py-2.5 text-sm font-semibold text-slate-800 shadow-[0_8px_24px_-18px_rgba(15,23,42,0.45)]"
            >
              <Home className="size-4 text-[#1d5ff0]" strokeWidth={1.8} />
              <span className="max-w-[12rem] truncate">{activeVenueName}</span>
              <ChevronDown className="size-4 text-slate-400" />
            </button>
            {licenseActive ? (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-700 ring-1 ring-emerald-200/80">
                <span className="size-1.5 rounded-full bg-emerald-500" />
                {t("overview.venue_active_badge")}
              </span>
            ) : null}
          </div>

          <div className="flex items-center gap-2">
            <label className="relative min-w-0 flex-1 lg:w-[22rem] lg:flex-none">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-slate-400" />
              <input
                type="search"
                placeholder={t("overview.search_placeholder")}
                className="h-11 w-full rounded-2xl border border-slate-200/80 bg-white pl-10 pr-14 text-sm text-slate-700 shadow-[0_8px_24px_-18px_rgba(15,23,42,0.4)] outline-none transition focus:border-[#1d5ff0]/40 focus:ring-4 focus:ring-[#1d5ff0]/10"
              />
              <kbd className="pointer-events-none absolute right-3 top-1/2 hidden -translate-y-1/2 rounded-md border border-slate-200 bg-slate-50 px-1.5 py-0.5 text-[10px] font-medium text-slate-400 sm:inline">
                {t("overview.search_shortcut")}
              </kbd>
            </label>
            <button
              type="button"
              className="relative flex size-11 shrink-0 items-center justify-center rounded-2xl border border-slate-200/80 bg-white text-slate-500 shadow-[0_8px_24px_-18px_rgba(15,23,42,0.4)]"
              aria-label={t("overview.notifications")}
            >
              <Bell className="size-4" />
              <span className="absolute right-2.5 top-2.5 size-2 rounded-full bg-[#1d5ff0] ring-2 ring-white" />
            </button>
            <Link
              to="/dashboard/settings"
              className="inline-flex items-center gap-1.5 rounded-2xl border border-slate-200/80 bg-white py-1.5 pl-1.5 pr-2.5 shadow-[0_8px_24px_-18px_rgba(15,23,42,0.4)]"
              aria-label={t("nav.profile_aria")}
            >
              <span className="flex size-8 items-center justify-center rounded-full bg-[#1d5ff0] text-xs font-bold text-white">
                {initials}
              </span>
              <ChevronDown className="size-3.5 text-slate-400" />
            </Link>
          </div>
        </div>

        {/* Hero — white card with laptop (mockup) */}
        <section className="relative mb-5 overflow-hidden rounded-[1.85rem] border border-slate-200/90 bg-white shadow-[0_22px_55px_-28px_rgba(15,23,42,0.5)] ring-1 ring-slate-100">
          <div
            className="pointer-events-none absolute inset-0"
            style={{
              background:
                "radial-gradient(ellipse 50% 85% at 6% 18%, rgba(29,95,240,0.12), transparent 58%), radial-gradient(ellipse 48% 75% at 94% 12%, rgba(56,189,248,0.18), transparent 52%), linear-gradient(180deg, rgba(248,250,255,0.9) 0%, rgba(255,255,255,0) 55%)",
            }}
          />
          <div className="relative grid gap-6 p-6 sm:p-8 lg:grid-cols-[1.1fr_0.9fr] lg:items-center lg:gap-6 lg:py-10 lg:pl-10 lg:pr-8">
            <div className="flex flex-col justify-center">
              <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[#1d5ff0]/90">
                {t("overview.welcome_eyebrow")}
              </p>
              <h1 className="mt-3 text-3xl font-bold tracking-tight text-slate-900 sm:text-[2.55rem] sm:leading-[1.08]">
                {t("overview.dashboard_heading")}
              </h1>
              <p className="mt-4 max-w-md text-sm leading-relaxed text-slate-500 sm:text-[15px]">
                {t("overview.welcome_hero_subtitle")}
              </p>
              {!restaurant ? (
                <Button
                  asChild
                  className="mt-6 h-11 w-fit rounded-2xl bg-[#1d5ff0] px-5 text-white hover:bg-[#174bdb]"
                >
                  <Link to="/dashboard/get-started">
                    <Plus className="mr-1.5 size-4" />
                    {t("overview.activate_license")}
                  </Link>
                </Button>
              ) : null}
            </div>
            <div className="flex min-h-[11rem] items-center justify-center py-3 lg:min-h-[13rem] lg:justify-end lg:pr-1">
              <HeroLaptop />
            </div>
          </div>
        </section>

        {/* KPI row — 6 cards */}
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
          <StatCard
            label={t("overview.stat_venues")}
            value={String(account?.venueCount ?? (restaurant ? 1 : 0))}
            icon={Building2}
            badge={
              (account?.activeVenueCount ?? (licenseActive ? 1 : 0)) > 0
                ? t("overview.stat_active_count", {
                    count: account?.activeVenueCount ?? (licenseActive ? 1 : 0),
                  })
                : undefined
            }
          />
          <StatCard
            label={t("overview.stat_devices")}
            value={`${deviceCount} / ${maxDevices || "—"}`}
            icon={Monitor}
            progress={maxDevices > 0 ? deviceProgress : undefined}
          />
          <StatCard
            label={t("overview.stat_staff")}
            value={String(account?.staffCount ?? 0)}
            icon={Users}
          />
          <StatCard
            label={t("overview.stat_products")}
            value={String(account?.productCount ?? 0)}
            icon={Package}
          />
          <StatCard
            label={t("overview.stat_license")}
            value={licenseActive ? t("venue.active") : t("overview.not_activated")}
            icon={Shield}
            badge={licenseActive ? t("venue.active") : undefined}
            badgeOnly={licenseActive}
          />
          <StatCard
            label={t("stat.days_remaining")}
            value={
              daysLeft != null ? t("stat.days_value", { count: daysLeft }) : "—"
            }
            subtitle={
              restaurant?.licenseExpiry
                ? t("overview.until_date", {
                    date: formatDate(restaurant.licenseExpiry, dateLocale),
                  })
                : t("overview.no_active_license")
            }
            icon={Calendar}
          />
        </div>

        {/* Middle row */}
        <div className="mt-5 grid grid-cols-1 gap-4 xl:grid-cols-12">
          <section className={cn(card, "flex flex-col p-5 sm:p-6 xl:col-span-5")}>
            <div className="flex items-center gap-3">
              <span className="flex size-11 items-center justify-center rounded-2xl bg-[#eef4ff] text-[#1d5ff0]">
                <HardDriveDownload className="size-5" strokeWidth={1.6} />
              </span>
              <div>
                <h3 className="text-base font-semibold text-slate-900">
                  {t("overview.setup_card_title")}
                </h3>
                <p className="text-xs text-slate-500">{t("install.subtitle")}</p>
              </div>
            </div>

            <div className="mt-4 flex gap-1 rounded-2xl bg-slate-100/90 p-1">
              {(
                [
                  { id: "windows" as const, label: t("install.tab_windows"), icon: Monitor },
                  { id: "mac" as const, label: t("install.tab_mac"), icon: Layers },
                  { id: "android" as const, label: t("install.tab_android"), icon: Smartphone },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setInstallTab(tab.id)}
                  className={cn(
                    "flex flex-1 items-center justify-center gap-1.5 rounded-xl px-2 py-2.5 text-xs font-semibold transition-colors",
                    installTab === tab.id
                      ? "bg-[#1d5ff0] text-white shadow-sm"
                      : "text-slate-500 hover:text-slate-700",
                  )}
                >
                  <tab.icon className="size-3.5" />
                  {tab.label}
                </button>
              ))}
            </div>

            <div className="mt-5 space-y-4">
              <dl className="space-y-2 rounded-2xl border border-slate-100 bg-[#f8faff] px-4 py-3 text-xs">
                <div className="flex justify-between gap-3">
                  <dt className="text-slate-400">{t("overview.installer_version")}</dt>
                  <dd className="font-semibold text-slate-800">v{versionLabel}</dd>
                </div>
                <div className="flex justify-between gap-3">
                  <dt className="text-slate-400">{t("overview.installer_size")}</dt>
                  <dd className="font-semibold text-slate-800">
                    {t("overview.installer_size_value")}
                  </dd>
                </div>
                <div className="flex justify-between gap-3">
                  <dt className="text-slate-400">{t("overview.installer_updated")}</dt>
                  <dd className="font-semibold text-slate-800">
                    {installerFileMtime || "—"}
                  </dd>
                </div>
              </dl>

              {installTab === "windows" ? (
                <div className="space-y-2">
                  <Button
                    type="button"
                    onClick={() => openInstallerDownload(installerUrlX64, "x64")}
                    className="h-11 w-full rounded-2xl bg-[#1d5ff0] text-white hover:bg-[#174bdb]"
                  >
                    <Download className="mr-2 size-4" />
                    {t("overview.download_for", { os: osLabel })}
                  </Button>
                  {installerUrlArm64 ? (
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => openInstallerDownload(installerUrlArm64, "arm64")}
                      className="h-10 w-full rounded-2xl"
                    >
                      {t("install.win_arm")}
                    </Button>
                  ) : null}
                </div>
              ) : (
                <p className="rounded-2xl bg-slate-50 px-3 py-6 text-center text-sm text-slate-500">
                  {installTab === "mac"
                    ? t("install.tab_mac_soon")
                    : t("install.tab_android_soon")}
                </p>
              )}
            </div>
          </section>

          <section className={cn(card, "p-5 sm:p-6 xl:col-span-4")}>
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-base font-semibold text-slate-900">
                {t("overview.my_venues")}
              </h3>
              <Link
                to="/dashboard/business-settings"
                className="inline-flex items-center text-[11px] font-semibold text-[#1d5ff0] hover:underline"
              >
                {t("overview.view_all")}
                <ArrowRight className="ml-1 size-3.5" />
              </Link>
            </div>
            <ul className="mt-4 space-y-2">
              {(account?.venues ?? []).slice(0, 5).map((venue) => (
                <li key={venue.id}>
                  <button
                    type="button"
                    onClick={() => void selectVenue(venue.id)}
                    className={cn(
                      "flex w-full items-center gap-3 rounded-2xl border px-3 py-3 text-left transition-colors",
                      restaurant?.id === venue.id
                        ? "border-[#c7d7ff] bg-[#eef4ff]"
                        : "border-slate-100 bg-[#f8faff] hover:border-slate-200",
                    )}
                  >
                    <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-white text-[#1d5ff0] shadow-sm">
                      <Building2 className="size-4" strokeWidth={1.7} />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-semibold text-slate-900">
                        {venue.name}
                      </span>
                      {venue.active ? (
                        <span className="mt-0.5 inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700">
                          <CheckCircle2 className="size-3" />
                          {t("venue.active")}
                        </span>
                      ) : null}
                    </span>
                    <ChevronRight className="size-4 shrink-0 text-slate-300" />
                  </button>
                </li>
              ))}
              {(account?.venues.length ?? 0) === 0 ? (
                <li className="rounded-2xl border border-dashed border-slate-200 bg-slate-50 px-4 py-8 text-center text-sm text-slate-500">
                  {t("overview.no_venues_list")}
                </li>
              ) : null}
            </ul>
          </section>

          <section className={cn(card, "p-5 sm:p-6 xl:col-span-3")}>
            <h3 className="text-base font-semibold text-slate-900">
              {t("overview.quick_actions")}
            </h3>
            <div className="mt-4 grid grid-cols-2 gap-3">
              {(
                [
                  {
                    label: t("overview.quick_download_pos"),
                    icon: Download,
                    to: "/dashboard/downloads",
                  },
                  {
                    label: t("overview.quick_manage_venues"),
                    icon: Building2,
                    to: "/dashboard/business-settings",
                  },
                  {
                    label: t("overview.quick_manage_team"),
                    icon: Users,
                    to: "/dashboard/team-access",
                  },
                  {
                    label: t("overview.quick_settings"),
                    icon: Settings,
                    to: "/dashboard/settings",
                  },
                ] as const
              ).map((action) => (
                <Link
                  key={action.to}
                  to={action.to}
                  className="flex flex-col items-center justify-center gap-2 rounded-2xl border border-slate-100 bg-[#f8faff] px-3 py-4 text-center transition-colors hover:border-[#c7d7ff] hover:bg-[#eef4ff]"
                >
                  <span className="flex size-10 items-center justify-center rounded-xl bg-white text-[#1d5ff0] shadow-sm">
                    <action.icon className="size-4" strokeWidth={1.7} />
                  </span>
                  <span className="text-[11px] font-semibold leading-tight text-slate-700">
                    {action.label}
                  </span>
                </Link>
              ))}
            </div>
          </section>
        </div>

        {/* Bottom row */}
        <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          <section className={cn(card, "p-5 sm:p-6")}>
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <span className="flex size-11 items-center justify-center rounded-full bg-[#eef4ff] text-sm font-bold text-[#1d5ff0]">
                  v{versionLabel}
                </span>
                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-slate-400">
                    {t("overview.latest_update")}
                  </p>
                  <p className="mt-0.5 text-sm font-semibold text-slate-900">
                    {t("overview.whats_new")}
                  </p>
                </div>
              </div>
              <span className="rounded-full bg-emerald-50 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wide text-emerald-700 ring-1 ring-emerald-200/80">
                {t("overview.update_new_badge")}
              </span>
            </div>
            <ul className="mt-4 space-y-2.5">
              {[
                t("overview.update_changelog_1"),
                t("overview.update_changelog_2"),
                t("overview.update_changelog_3"),
              ].map((line) => (
                <li key={line} className="flex items-start gap-2 text-xs text-slate-600">
                  <CheckCircle2 className="mt-0.5 size-3.5 shrink-0 text-emerald-500" />
                  {line}
                </li>
              ))}
            </ul>
            <Link
              to="/dashboard/downloads"
              className="mt-5 inline-flex items-center text-[11px] font-semibold text-[#1d5ff0] hover:underline"
            >
              {t("overview.update_history")}
              <ArrowRight className="ml-1 size-3.5" />
            </Link>
          </section>

          <section className={cn(card, "p-5 sm:p-6")}>
            <div className="flex items-center justify-between">
              <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-slate-400">
                {t("activity.title")}
              </p>
              <Link
                to="/dashboard/support"
                className="inline-flex items-center text-[11px] font-semibold text-[#1d5ff0] hover:underline"
              >
                {t("overview.view_all")}
                <ArrowRight className="ml-1 size-3.5" />
              </Link>
            </div>
            {activity.length === 0 ? (
              <p className="mt-4 text-xs leading-relaxed text-slate-500">{t("activity.empty")}</p>
            ) : (
              <ul className="relative mt-4 space-y-4 before:absolute before:bottom-1 before:left-[7px] before:top-1 before:w-px before:bg-slate-200">
                {activity.slice(0, 4).map((item) => (
                  <li key={item.id} className="relative flex gap-3">
                    <span className="relative z-10 mt-1 size-3.5 shrink-0 rounded-full border-2 border-white bg-[#1d5ff0] shadow" />
                    <div className="min-w-0">
                      <p className="truncate text-xs font-semibold capitalize text-slate-800">
                        {item.action.replace(/_/g, " ")}
                      </p>
                      <p className="mt-0.5 text-[10px] text-slate-400">
                        {formatDateTime(item.createdAt, dateLocale)}
                      </p>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className={cn(card, "p-5 sm:p-6")}>
            <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-slate-400">
              {t("overview.system_status")}
            </p>
            <div
              className={cn(
                "mt-4 flex flex-col items-center rounded-[1.25rem] px-4 py-8 text-center",
                systemOk === false
                  ? "bg-amber-50"
                  : systemOk === true
                    ? "bg-emerald-50"
                    : "bg-slate-50",
              )}
            >
              <span
                className={cn(
                  "flex size-14 items-center justify-center rounded-full",
                  systemOk === false
                    ? "bg-amber-100 text-amber-600"
                    : systemOk === true
                      ? "bg-emerald-100 text-emerald-600"
                      : "bg-slate-100 text-slate-400",
                )}
              >
                <CheckCircle2 className="size-7" strokeWidth={1.7} />
              </span>
              <p className="mt-4 text-sm font-semibold text-slate-900">
                {systemOk === null
                  ? t("overview.system_checking")
                  : systemOk
                    ? t("overview.system_ok_title")
                    : t("overview.system_degraded_title")}
              </p>
              <p className="mt-1 max-w-xs text-xs text-slate-500">
                {systemOk === null
                  ? "…"
                  : systemOk
                    ? t("overview.system_ok_body")
                    : t("overview.system_degraded_body", { count: degradedCount })}
              </p>
              <Link
                to="/dashboard/system-status"
                className="mt-4 inline-flex items-center text-[11px] font-semibold text-[#1d5ff0] hover:underline"
              >
                {t("overview.view_all")}
                <ArrowRight className="ml-1 size-3.5" />
              </Link>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}

import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { toast } from "sonner";
import { Button } from "@/components/ui/button.tsx";
import { Skeleton } from "@/components/ui/skeleton.tsx";
import { cn } from "@/lib/utils.ts";
import { useDashboardRestaurant } from "@/hooks/use-dashboard-restaurant.ts";
import { useDashboardLocale } from "@/pages/dashboard/_components/dashboard-locale-context.tsx";
import {
  dashboardDateLocale,
  dashboardPlanLabel,
  dashboardTypeLabel,
} from "@/lib/dashboard-i18n.ts";
import {
  fetchDashboardMonthlyOverview,
  fetchDashboardRecentActivity,
  fetchDashboardSetupProgress,
  fetchDashboardVenueSummary,
  type DashboardActivityItem,
  type DashboardMonthlyOverview,
  type DashboardSetupProgress,
  type DashboardVenueSummary,
} from "@/lib/dashboard-overview-data.ts";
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
} from "@/lib/site-constants.ts";
import { useLiveBuildMeta } from "@/hooks/use-live-build-meta.ts";
import type { LucideIcon } from "lucide-react";
import {
  ArrowRight,
  Bell,
  Calendar,
  CheckCircle2,
  ChevronDown,
  Circle,
  Download,
  HardDriveDownload,
  Home,
  Layers,
  MapPin,
  Monitor,
  Package,
  PackageCheck,
  Plus,
  Printer,
  RefreshCw,
  Search,
  Shield,
  Smartphone,
  Timer,
  Users,
  UtensilsCrossed,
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

const shell = "w-full min-w-0 px-4 pb-12 pt-16 sm:px-6 md:px-8 lg:px-10";

const card =
  "rounded-[1.35rem] border border-slate-200/70 bg-white shadow-[0_10px_40px_-28px_rgba(15,23,42,0.35)]";

const SETUP_STEP_KEYS = [
  "setup.install",
  "setup.activate",
  "setup.printer",
  "setup.tables",
  "setup.products",
] as const;

const EMPTY_SETUP_STEP_KEYS = [
  "overview.setup_step_install",
  "overview.setup_step_activate",
  "overview.setup_step_printer",
  "overview.setup_step_tables",
  "overview.setup_step_products",
] as const;

function PremiumStatCard({
  label,
  value,
  subtitle,
  icon: Icon,
  badge,
  progress,
  warn,
}: {
  label: string;
  value: string;
  subtitle?: string;
  icon: LucideIcon;
  badge?: { label: string; tone: "success" | "info" };
  progress?: number;
  warn?: boolean;
}) {
  return (
    <div
      className={cn(
        card,
        "flex min-h-[104px] flex-col justify-between gap-3 p-4",
        warn && "border-amber-200/80 bg-amber-50/40",
      )}
    >
      <div className="flex items-start gap-3">
        <span className="flex size-10 shrink-0 items-center justify-center rounded-2xl bg-[#eef4ff] text-[#1d5ff0]">
          <Icon className="size-5" strokeWidth={1.6} />
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-slate-400">
            {label}
          </p>
          <div className="mt-1 flex flex-wrap items-center gap-2">
            <p className="truncate text-lg font-semibold tracking-tight text-slate-900">
              {value}
            </p>
            {badge ? (
              <span
                className={cn(
                  "inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold",
                  badge.tone === "success"
                    ? "bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200/80"
                    : "bg-sky-50 text-sky-700 ring-1 ring-sky-200/80",
                )}
              >
                <span
                  className={cn(
                    "size-1.5 rounded-full",
                    badge.tone === "success" ? "bg-emerald-500" : "bg-sky-500",
                  )}
                />
                {badge.label}
              </span>
            ) : null}
          </div>
          {subtitle ? (
            <p className="mt-0.5 truncate text-[11px] text-slate-400">{subtitle}</p>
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

function SoftAreaChart({
  points,
  ariaLabel,
}: {
  points: number[];
  ariaLabel: string;
}) {
  const width = 640;
  const height = 160;
  const series = points.length ? points : [0];
  const max = Math.max(...series, 1);
  const coords = series.map((value, index) => {
    const x = series.length <= 1 ? 0 : (index / (series.length - 1)) * width;
    const y = height - (value / max) * (height - 24) - 12;
    return { x, y };
  });
  const line = coords.map((p) => `${p.x},${p.y}`).join(" ");
  const area = `0,${height} ${line} ${width},${height}`;

  return (
    <div className="relative mt-5 h-[168px] overflow-hidden rounded-2xl bg-gradient-to-b from-[#f4f8ff] to-white">
      <svg
        viewBox={`0 0 ${width} ${height}`}
        preserveAspectRatio="none"
        className="absolute inset-0 h-full w-full"
        aria-label={ariaLabel}
      >
        <defs>
          <linearGradient id="premiumAreaFill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#1d5ff0" stopOpacity="0.28" />
            <stop offset="100%" stopColor="#1d5ff0" stopOpacity="0.02" />
          </linearGradient>
        </defs>
        <polygon points={area} fill="url(#premiumAreaFill)" />
        <polyline
          points={line}
          fill="none"
          stroke="#1d5ff0"
          strokeWidth="3"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    </div>
  );
}

function TopBar({
  venueName,
  venueActive,
  venueActiveLabel,
  searchPlaceholder,
  shortcutLabel,
}: {
  venueName: string;
  venueActive: boolean;
  venueActiveLabel: string;
  searchPlaceholder: string;
  shortcutLabel: string;
}) {
  return (
    <div className="mb-6 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
      <div className="flex flex-wrap items-center gap-2.5">
        <button
          type="button"
          className="inline-flex items-center gap-2 rounded-2xl border border-slate-200/80 bg-white px-3.5 py-2.5 text-sm font-semibold text-slate-800 shadow-[0_8px_24px_-18px_rgba(15,23,42,0.45)]"
        >
          <Home className="size-4 text-[#1d5ff0]" strokeWidth={1.8} />
          <span className="max-w-[12rem] truncate">{venueName}</span>
          <ChevronDown className="size-4 text-slate-400" />
        </button>
        {venueActive ? (
          <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-700 ring-1 ring-emerald-200/80">
            <span className="size-1.5 rounded-full bg-emerald-500" />
            {venueActiveLabel}
          </span>
        ) : null}
      </div>

      <div className="flex items-center gap-2">
        <label className="relative min-w-0 flex-1 lg:w-[22rem] lg:flex-none">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-slate-400" />
          <input
            type="search"
            placeholder={searchPlaceholder}
            className="h-11 w-full rounded-2xl border border-slate-200/80 bg-white pl-10 pr-14 text-sm text-slate-700 shadow-[0_8px_24px_-18px_rgba(15,23,42,0.4)] outline-none transition focus:border-[#1d5ff0]/40 focus:ring-4 focus:ring-[#1d5ff0]/10"
          />
          <kbd className="pointer-events-none absolute right-3 top-1/2 hidden -translate-y-1/2 rounded-md border border-slate-200 bg-slate-50 px-1.5 py-0.5 text-[10px] font-medium text-slate-400 sm:inline">
            {shortcutLabel}
          </kbd>
        </label>
        <button
          type="button"
          className="relative flex size-11 shrink-0 items-center justify-center rounded-2xl border border-slate-200/80 bg-white text-slate-500 shadow-[0_8px_24px_-18px_rgba(15,23,42,0.4)]"
          aria-label="Notifications"
        >
          <Bell className="size-4" />
          <span className="absolute right-2.5 top-2.5 size-2 rounded-full bg-[#1d5ff0] ring-2 ring-white" />
        </button>
      </div>
    </div>
  );
}

export default function DashboardOverviewModern() {
  const { restaurant } = useDashboardRestaurant();
  const { user } = useUserRole();
  const { t, lang } = useDashboardLocale();
  const [installTab, setInstallTab] = useState<"windows" | "mac" | "android">("windows");
  const [setup, setSetup] = useState<DashboardSetupProgress | null>(null);
  const [activity, setActivity] = useState<DashboardActivityItem[]>([]);
  const [monthly, setMonthly] = useState<DashboardMonthlyOverview>({
    sales: 0,
    orders: 0,
    averageOrder: 0,
    points: [],
  });
  const [summary, setSummary] = useState<DashboardVenueSummary>({
    products: 0,
    staff: 0,
    tables: 0,
    printers: 0,
  });
  const live = useLiveBuildMeta();
  const versionLabel = live?.appVersion ?? APP_VERSION_LABEL;
  const installerFileMtime =
    formatInstallerDisplayFromIso(live?.installerUpdatedAt) ??
    formattedInstallerMtime();
  const installerUrlX64 = windowsInstallerX64Href(versionLabel);
  const installerUrlArm64 = windowsInstallerArm64Href(versionLabel);
  const dateLocale = dashboardDateLocale(lang);
  const displayName = user?.name?.trim() || t("overview.welcome_user");

  useEffect(() => {
    if (!restaurant?.id) return;
    let cancelled = false;
    void (async () => {
      const [progress, logs, monthlyOverview, venueSummary] = await Promise.all([
        fetchDashboardSetupProgress(restaurant.id, {
          licenseActive: restaurant.licenseStatus === "active",
          hasRegisteredDevice: restaurant.registeredDeviceIds.length > 0,
        }),
        fetchDashboardRecentActivity(restaurant.id, 5),
        fetchDashboardMonthlyOverview(restaurant.id),
        fetchDashboardVenueSummary(restaurant.id),
      ]);
      if (cancelled) return;
      setSetup(progress);
      setActivity(logs);
      setMonthly(monthlyOverview);
      setSummary(venueSummary);
    })();
    return () => {
      cancelled = true;
    };
  }, [restaurant?.id, restaurant?.licenseStatus, restaurant?.registeredDeviceIds.length]);

  const summaryMetrics = useMemo(
    () => [
      { label: t("overview.summary_products"), value: summary.products, Icon: Package },
      { label: t("overview.summary_staff"), value: summary.staff, Icon: Users },
      { label: t("overview.summary_tables"), value: summary.tables, Icon: UtensilsCrossed },
      { label: t("overview.summary_printers"), value: summary.printers, Icon: Printer },
    ],
    [summary, t],
  );

  if (restaurant === undefined) {
    return (
      <div className={cn(shell, "space-y-4")}>
        <Skeleton className="h-12 w-72 rounded-2xl" />
        <Skeleton className="h-40 w-full rounded-[1.5rem]" />
        <div className="grid gap-3 sm:grid-cols-3 xl:grid-cols-5">
          <Skeleton className="h-28 rounded-[1.35rem]" />
          <Skeleton className="h-28 rounded-[1.35rem]" />
          <Skeleton className="h-28 rounded-[1.35rem]" />
          <Skeleton className="h-28 rounded-[1.35rem]" />
          <Skeleton className="h-28 rounded-[1.35rem]" />
        </div>
      </div>
    );
  }

  const openInstallerDownload = (url: string, arch: "x64" | "arm64") => {
    triggerInstallerDownload(url, arch, versionLabel);
    toast.success(t("toast.download_started"));
  };

  if (!restaurant) {
    return (
      <div data-dashboard-overview className="min-h-full w-full bg-[#f6f8fc] text-slate-900">
        <div className={shell}>
          <TopBar
            venueName={t("overview.no_venue_yet")}
            venueActive={false}
            venueActiveLabel={t("overview.venue_active_badge")}
            searchPlaceholder={t("overview.search_placeholder")}
            shortcutLabel={t("overview.search_shortcut")}
          />

          <section className="relative mb-6 overflow-hidden rounded-[1.75rem] border border-slate-200/70 bg-white p-6 shadow-[0_18px_50px_-34px_rgba(15,23,42,0.4)] sm:p-8">
            <div
              className="pointer-events-none absolute -left-10 top-0 h-56 w-[28rem] rounded-full opacity-80"
              style={{
                background:
                  "radial-gradient(circle, rgba(29,95,240,0.16), transparent 68%)",
              }}
            />
            <div className="relative grid gap-6 lg:grid-cols-[1.1fr_0.9fr] lg:items-center">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[#1d5ff0]/80">
                  {t("overview.welcome_eyebrow")}
                </p>
                <h1 className="mt-2 text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl">
                  {t("overview.welcome", { name: displayName })}
                </h1>
                <p className="mt-3 max-w-xl text-sm leading-relaxed text-slate-500">
                  {t("overview.empty_subtitle")}
                </p>
                <Button
                  asChild
                  className="mt-6 h-11 rounded-2xl bg-[#1d5ff0] px-5 text-white hover:bg-[#174bdb]"
                >
                  <Link to="/dashboard/get-started">
                    <Plus className="mr-1.5 size-4" />
                    {t("overview.activate_license")}
                  </Link>
                </Button>
              </div>
              <div className="overflow-hidden rounded-[1.35rem]">
                <img
                  src="/marketing/home-hero-pos.jpg"
                  alt=""
                  className="h-44 w-full object-cover sm:h-52"
                />
              </div>
            </div>
          </section>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-5">
            <PremiumStatCard
              label={t("overview.stat_active_license")}
              value={t("overview.not_activated")}
              subtitle={t("overview.setup_required")}
              icon={Shield}
            />
            <PremiumStatCard
              label={t("stat.plan")}
              value="—"
              subtitle={t("overview.choose_during_activation")}
              icon={Layers}
            />
            <PremiumStatCard
              label={t("stat.days_remaining")}
              value="—"
              subtitle={t("overview.no_active_license")}
              icon={Timer}
            />
            <PremiumStatCard
              label={t("devices.title")}
              value="0"
              subtitle={t("overview.no_connected_devices")}
              icon={Monitor}
            />
            <PremiumStatCard
              label={t("venue.last_sync")}
              value={t("overview.not_yet")}
              subtitle={t("overview.activate_pos_first")}
              icon={RefreshCw}
            />
          </div>
        </div>
      </div>
    );
  }

  const daysLeft = daysUntil(restaurant.licenseExpiry);
  const isExpiringSoon = daysLeft <= 7;
  const deviceCount = restaurant.registeredDeviceIds.length;
  const maxDevices = restaurant.maxTerminals;
  const deviceProgress = maxDevices > 0 ? (deviceCount / maxDevices) * 100 : 0;
  const typeLabel = dashboardTypeLabel(restaurant.type, lang);
  const planLabel = dashboardPlanLabel(restaurant.plan, lang);
  const licenseActive = restaurant.licenseStatus === "active";
  const lastSyncLabel = restaurant.lastPosSyncAt
    ? formatDateTime(restaurant.lastPosSyncAt, dateLocale)
    : t("venue.last_sync_never");
  const osLabel =
    installTab === "windows"
      ? t("install.tab_windows")
      : installTab === "mac"
        ? t("install.tab_mac")
        : t("install.tab_android");

  return (
    <div data-dashboard-overview className="min-h-full w-full bg-[#f6f8fc] text-slate-900">
      <div className={shell}>
        <TopBar
          venueName={restaurant.name}
          venueActive={licenseActive}
          venueActiveLabel={t("overview.venue_active_badge")}
          searchPlaceholder={t("overview.search_placeholder")}
          shortcutLabel={t("overview.search_shortcut")}
        />

        {/* Hero */}
        <section className="relative mb-5 overflow-hidden rounded-[1.75rem] border border-slate-200/70 bg-white shadow-[0_18px_50px_-34px_rgba(15,23,42,0.4)]">
          <div
            className="pointer-events-none absolute inset-0"
            style={{
              background:
                "radial-gradient(ellipse 55% 90% at 8% 20%, rgba(29,95,240,0.14), transparent 60%), radial-gradient(ellipse 40% 70% at 55% 0%, rgba(56,189,248,0.10), transparent 55%)",
            }}
          />
          <div className="relative grid gap-6 p-6 sm:p-8 lg:grid-cols-[1.05fr_0.95fr] lg:items-center lg:gap-10">
            <div className="flex flex-col justify-center py-2 lg:py-4">
              <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[#1d5ff0]/85">
                {t("overview.welcome_eyebrow")}
              </p>
              <h1 className="mt-3 text-3xl font-bold tracking-tight text-slate-900 sm:text-[2.5rem] sm:leading-[1.1]">
                {restaurant.name}
              </h1>
              <p className="mt-4 max-w-md text-sm leading-relaxed text-slate-500 sm:text-[15px]">
                {t("overview.welcome_hero_subtitle")}
              </p>
            </div>
            <div className="relative overflow-hidden rounded-[1.35rem] shadow-[0_16px_40px_-24px_rgba(15,23,42,0.45)]">
              <img
                src="/marketing/home-hero-pos.jpg"
                alt=""
                className="h-44 w-full object-cover sm:h-52 lg:h-[11.5rem]"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-slate-950/40 via-transparent to-transparent" />
              <span className="absolute bottom-3 left-3 rounded-full bg-white/95 px-3 py-1 text-xs font-semibold tracking-wide text-slate-800 backdrop-blur">
                VyntexPOS
              </span>
            </div>
          </div>
        </section>

        {/* KPI row */}
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-5">
          <PremiumStatCard
            label={t("overview.stat_active_license")}
            value={typeLabel}
            icon={Shield}
            badge={
              licenseActive
                ? { label: t("venue.active"), tone: "success" }
                : undefined
            }
          />
          <PremiumStatCard
            label={t("stat.plan")}
            value={planLabel}
            subtitle={t("overview.device_limit", { count: maxDevices })}
            icon={Layers}
          />
          <PremiumStatCard
            label={t("stat.days_remaining")}
            value={t("stat.days_value", { count: daysLeft })}
            subtitle={t("overview.until_date", {
              date: formatDate(restaurant.licenseExpiry, dateLocale),
            })}
            icon={Timer}
            warn={isExpiringSoon}
          />
          <PremiumStatCard
            label={t("devices.title")}
            value={`${deviceCount} / ${maxDevices}`}
            subtitle={t("overview.active_devices")}
            icon={Monitor}
            progress={deviceProgress}
          />
          <PremiumStatCard
            label={t("venue.last_sync")}
            value={
              restaurant.lastPosSyncAt
                ? formatDateTime(restaurant.lastPosSyncAt, dateLocale)
                : t("overview.not_yet")
            }
            icon={RefreshCw}
            badge={
              restaurant.lastPosSyncAt
                ? { label: t("overview.synced_badge"), tone: "success" }
                : undefined
            }
          />
        </div>

        {/* Middle: summary + setup */}
        <div className="mt-5 grid grid-cols-1 gap-4 xl:grid-cols-12">
          <section className={cn(card, "p-5 sm:p-6 xl:col-span-7")}>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-base font-semibold text-slate-900">
                {t("overview.summary_title")}
              </h2>
              <span className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-[11px] font-medium text-slate-500">
                {t("overview.summary_range")}
                <ChevronDown className="size-3.5" />
              </span>
            </div>

            <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
              {summaryMetrics.map(({ label, value, Icon }) => (
                <div
                  key={label}
                  className="rounded-2xl border border-slate-100 bg-[#f8faff] px-3 py-3"
                >
                  <span className="flex size-8 items-center justify-center rounded-xl bg-white text-[#1d5ff0] shadow-sm">
                    <Icon className="size-4" strokeWidth={1.7} />
                  </span>
                  <p className="mt-3 text-xl font-bold tabular-nums text-slate-900">{value}</p>
                  <p className="mt-0.5 text-[11px] font-medium text-slate-400">{label}</p>
                </div>
              ))}
            </div>

            <SoftAreaChart
              points={monthly.points.length ? monthly.points : [2, 4, 3, 6, 5, 8, 7, 9]}
              ariaLabel={t("overview.sales_trend_aria")}
            />
          </section>

          <section className={cn(card, "flex flex-col p-5 sm:p-6 xl:col-span-5")}>
            <div className="flex items-center gap-3">
              <span className="flex size-11 items-center justify-center rounded-2xl bg-[#eef4ff] text-[#1d5ff0]">
                <HardDriveDownload className="size-5" strokeWidth={1.6} />
              </span>
              <div>
                <h3 className="text-base font-semibold text-slate-900">
                  {t("install.title")}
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

            <div className="mt-5 grid flex-1 gap-4 sm:grid-cols-[1fr_1fr] sm:items-center">
              <div className="overflow-hidden rounded-2xl border border-slate-100 bg-[#f8faff]">
                <img
                  src="/marketing/register-devices-light.png"
                  alt=""
                  className="h-36 w-full object-contain object-center p-2 sm:h-40"
                />
              </div>
              <div className="space-y-3">
                <dl className="space-y-2 text-xs">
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
            </div>
          </section>
        </div>

        {/* Bottom row */}
        <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
          <section className={cn(card, "p-5")}>
            <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-slate-400">
              {t("venue.label")}
            </p>
            <h3 className="mt-2 text-lg font-semibold text-slate-900">{restaurant.name}</h3>
            {restaurant.address?.trim() ? (
              <p className="mt-3 flex items-start gap-2 text-sm text-slate-500">
                <MapPin className="mt-0.5 size-4 shrink-0 text-[#1d5ff0]" />
                {restaurant.address}
              </p>
            ) : null}
            <div className="mt-4 flex items-center gap-2 rounded-2xl border border-slate-100 bg-[#f8faff] px-3 py-2.5 text-sm text-slate-600">
              <Calendar className="size-4 shrink-0 text-[#1d5ff0]" strokeWidth={1.6} />
              <span>
                {t("venue.expires")}{" "}
                <span className="font-semibold text-slate-900">
                  {formatDate(restaurant.licenseExpiry, dateLocale)}
                </span>
              </span>
            </div>
          </section>

          <section className={cn(card, "p-5")}>
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-slate-400">
                  {t("setup.title")}
                </p>
                <p className="mt-1 text-sm font-semibold text-slate-900">
                  {setup?.percent === 100
                    ? t("overview.setup_complete")
                    : t("overview.setup_on_track")}
                </p>
              </div>
              <span className="text-sm font-bold tabular-nums text-[#1d5ff0]">
                {setup?.percent ?? 0}%
              </span>
            </div>
            <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-slate-100">
              <div
                className="h-full rounded-full bg-[#1d5ff0] transition-all duration-500"
                style={{ width: `${setup?.percent ?? 0}%` }}
              />
            </div>
            <ul className="mt-4 space-y-2.5">
              {(setup?.steps ?? []).map((step, i) => (
                <li key={step.id} className="flex items-center gap-2.5 text-xs">
                  {step.done ? (
                    <span className="flex size-5 items-center justify-center rounded-full bg-emerald-50 text-emerald-600">
                      <CheckCircle2 className="size-3.5" />
                    </span>
                  ) : (
                    <Circle className="size-5 shrink-0 text-slate-300" />
                  )}
                  <span className={step.done ? "text-slate-500" : "font-medium text-slate-800"}>
                    {t(SETUP_STEP_KEYS[i] ?? "setup.install")}
                  </span>
                </li>
              ))}
              {!setup ? (
                EMPTY_SETUP_STEP_KEYS.map((key) => (
                  <li key={key} className="flex items-center gap-2.5 text-xs text-slate-500">
                    <Circle className="size-5 text-slate-300" />
                    {t(key)}
                  </li>
                ))
              ) : null}
            </ul>
          </section>

          <section className={cn(card, "p-5")}>
            <div className="flex items-center justify-between">
              <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-slate-400">
                {t("activity.title")}
              </p>
              <Link
                to="/dashboard/support"
                className="text-[11px] font-semibold text-[#1d5ff0] hover:underline"
              >
                {t("overview.view_all")}
              </Link>
            </div>
            {activity.length === 0 ? (
              <p className="mt-4 text-xs leading-relaxed text-slate-500">{t("activity.empty")}</p>
            ) : (
              <ul className="relative mt-4 space-y-4 before:absolute before:bottom-1 before:left-[7px] before:top-1 before:w-px before:bg-slate-200">
                {activity.slice(0, 4).map((item) => (
                  <li key={item.id} className="relative flex gap-3 pl-0">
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

          <section className={cn(card, "p-5")}>
            <div className="flex items-center justify-between">
              <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-slate-400">
                {t("overview.notifications")}
              </p>
              <Link
                to="/dashboard/settings?tab=notifications"
                className="text-[11px] font-semibold text-[#1d5ff0] hover:underline"
              >
                {t("overview.view_all")}
              </Link>
            </div>
            <div className="mt-4 space-y-3">
              <div className="flex gap-3 rounded-2xl bg-[#eef4ff] p-3">
                <PackageCheck className="mt-0.5 size-4 shrink-0 text-[#1d5ff0]" />
                <div>
                  <p className="text-xs font-semibold text-slate-800">
                    {t("overview.pos_up_to_date")}
                  </p>
                  <p className="mt-0.5 text-[10px] text-slate-500">
                    {t("overview.version_available", { version: versionLabel })}
                  </p>
                </div>
              </div>
              <div className="flex gap-3 rounded-2xl bg-emerald-50 p-3">
                <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-emerald-500" />
                <div>
                  <p className="text-xs font-semibold text-slate-800">
                    {t("overview.cloud_sync_enabled")}
                  </p>
                  <p className="mt-0.5 text-[10px] text-slate-500">{lastSyncLabel}</p>
                </div>
              </div>
            </div>
          </section>
        </div>

        <section className="mt-4 flex flex-col gap-4 rounded-[1.35rem] border border-[#dbe7ff] bg-gradient-to-r from-[#eef4ff] to-[#f8faff] px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-sm font-semibold text-slate-900">{t("overview.upgrade_title")}</p>
            <p className="mt-0.5 text-xs text-slate-500">{t("overview.upgrade_hint")}</p>
          </div>
          <Button
            asChild
            variant="outline"
            className="shrink-0 rounded-2xl border-[#c7d7ff] bg-white text-[#1d5ff0] hover:bg-[#eef4ff]"
          >
            <Link to="/dashboard/settings?tab=billing">
              {t("overview.upgrade_now")} <ArrowRight className="ml-2 size-4" />
            </Link>
          </Button>
        </section>
      </div>
    </div>
  );
}

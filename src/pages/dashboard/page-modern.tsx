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
import {
  PortalHills,
  PortalTopBar,
  portalCard as card,
  portalShell as shell,
  portalShortName as shortName,
} from "@/pages/dashboard/_components/portal-chrome.tsx";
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
  windowsInstallerX64Href,
} from "@/lib/installer-download-urls.ts";
import { APP_VERSION_LABEL } from "@/lib/site-constants.ts";
import { useLiveBuildMeta } from "@/hooks/use-live-build-meta.ts";
import { checkVyntexServices, type ServiceHealth } from "@/lib/system-status.ts";
import type { LucideIcon } from "lucide-react";
import {
  ArrowRight,
  Building2,
  CheckCircle2,
  Download,
  Activity,
  Monitor,
  Shield,
  Smartphone,
  Users,
} from "lucide-react";

function formatShortDate(iso: string, locale: string) {
  const d = new Date(iso);
  if (!Number.isFinite(d.getTime())) return "";
  return d.toLocaleDateString(locale, { day: "numeric", month: "short", year: "numeric" });
}

function activityWhen(iso: string, locale: string, todayLabel: string) {
  const d = new Date(iso);
  if (!Number.isFinite(d.getTime())) return "";
  const time = d.toLocaleTimeString(locale, { hour: "2-digit", minute: "2-digit" });
  if (d.toDateString() === new Date().toDateString()) return `${todayLabel}, ${time}`;
  return d.toLocaleString(locale, { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" });
}

function planTitle(plan: string | null | undefined, label: (key: string) => string) {
  const id = (plan ?? "").toLowerCase();
  if (id === "professional" || id === "pro") return "VyntexPOS Pro";
  if (id === "enterprise") return `VyntexPOS ${label("plan.enterprise")}`;
  if (id === "starter") return `VyntexPOS ${label("plan.starter")}`;
  if (!id) return "VyntexPOS";
  return `VyntexPOS ${plan}`;
}

function LaptopArt() {
  return (
    <svg viewBox="0 0 180 120" className="h-24 w-36" aria-hidden>
      <rect x="28" y="10" width="124" height="78" rx="8" fill="#f8fafc" stroke="#e2e8f0" />
      <rect x="36" y="18" width="108" height="62" rx="4" fill="#fff1f2" />
      <text x="90" y="58" textAnchor="middle" fontSize="28" fontWeight="800" fill="#ef2436">V</text>
      <path d="M14 92h152l-12 14H26L14 92z" fill="#e2e8f0" />
      <path d="M70 92h40v4H70z" fill="#cbd5e1" />
    </svg>
  );
}

function StatTile({
  label,
  value,
  icon: Icon,
  badge,
  progress,
}: {
  label: string;
  value: string;
  icon: LucideIcon;
  badge?: string;
  progress?: number;
}) {
  return (
    <div className={cn(card, "flex min-h-[108px] flex-col justify-between p-4")}>
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <span className="flex size-9 items-center justify-center rounded-xl bg-[#f4f6fb] text-[#ef2436]">
            <Icon className="size-[18px]" strokeWidth={1.7} />
          </span>
          <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-slate-400">{label}</p>
        </div>
        {badge ? (
          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-600">
            <CheckCircle2 className="size-3" />
            {badge}
          </span>
        ) : null}
      </div>
      <p className="mt-3 text-[1.65rem] font-bold leading-none tracking-tight text-slate-900">{value}</p>
      {typeof progress === "number" ? (
        <div className="mt-3 flex items-center gap-2">
          <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-slate-100">
            <div
              className="h-full rounded-full bg-[#ef2436]"
              style={{ width: `${Math.max(0, Math.min(100, progress))}%` }}
            />
          </div>
          <span className="text-[11px] font-semibold text-slate-400">{Math.round(progress)}%</span>
        </div>
      ) : null}
    </div>
  );
}

export default function DashboardOverviewModern() {
  const { restaurant, refresh } = useDashboardRestaurant();
  const { user } = useUserRole();
  const { t, lang } = useDashboardLocale();
  const [activity, setActivity] = useState<DashboardActivityItem[]>([]);
  const [account, setAccount] = useState<DashboardAccountOverview | null>(null);
  const [services, setServices] = useState<ServiceHealth[] | null>(null);
  const [systemOk, setSystemOk] = useState<boolean | null>(null);
  const live = useLiveBuildMeta();
  const versionLabel = live?.appVersion ?? APP_VERSION_LABEL;
  const installerUrlX64 = windowsInstallerX64Href(versionLabel);
  const dateLocale = dashboardDateLocale(lang);
  const displayName = user?.name?.trim() || user?.email || t("overview.welcome_user");
  const activeVenueName = restaurant?.name ?? t("overview.no_venue_yet");
  const licenseActive = restaurant?.licenseStatus === "active";
  const firstName = shortName(displayName) || t("overview.welcome_user");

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
        const next = await checkVyntexServices();
        if (cancelled) return;
        setServices(next);
        setSystemOk(next.every((s) => s.operational));
      } catch {
        if (!cancelled) {
          setServices(null);
          setSystemOk(null);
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

  const deviceCount = account?.deviceCount ?? restaurant?.registeredDeviceIds.length ?? 0;
  const maxDevices = account?.maxDevices || restaurant?.maxTerminals || 0;
  const deviceProgress = maxDevices > 0 ? (deviceCount / maxDevices) * 100 : 0;
  const venueCount = account?.venueCount ?? (restaurant ? 1 : 0);
  const activeVenues = account?.activeVenueCount ?? (licenseActive ? 1 : 0);
  const licenseSeats = maxDevices > 0 ? `${deviceCount}/${maxDevices}` : String(deviceCount);
  const expiryLabel = restaurant?.licenseExpiry
    ? formatShortDate(restaurant.licenseExpiry, dateLocale)
    : "";
  const serviceRows = [
    { key: "api" as const, label: t("portal.api") },
    { key: "authentication" as const, label: t("portal.database") },
    { key: "cloud" as const, label: t("portal.cloud") },
  ];

  if (restaurant === undefined) {
    return (
      <div className={cn(shell, "space-y-4")}>
        <Skeleton className="h-12 w-80 rounded-2xl" />
        <Skeleton className="h-16 w-full rounded-2xl" />
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} className="h-28 rounded-[1.35rem]" />
          ))}
        </div>
      </div>
    );
  }

  return (
    <div data-dashboard-overview className="min-h-full w-full bg-[#f4f6fb] text-slate-900">
      <div className={shell}>
        <PortalTopBar
          venues={account?.venues ?? []}
          venueLabel={activeVenueName}
          selectedVenueId={restaurant?.id}
          onSelectVenue={(id) => void selectVenue(id)}
          statusOk={systemOk}
          statusOkLabel={t("portal.system_active")}
          statusBadLabel={t("portal.system_attention")}
        />

        <section className="relative mb-5 min-h-[6.5rem] py-4">
          <PortalHills />
          <h1 className="relative text-[1.65rem] font-bold tracking-tight text-slate-900 sm:text-[1.85rem]">
            {t("portal.hello")} <span className="text-[#ef2436]">{firstName}</span> 👋
          </h1>
          <p className="relative mt-1 max-w-xl text-sm text-slate-500">{t("portal.subtitle")}</p>
        </section>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <StatTile
            label={t("overview.stat_venues")}
            value={venueCount > 0 ? `${activeVenues}/${venueCount}` : "0"}
            icon={Building2}
            badge={activeVenues > 0 ? t("portal.active") : undefined}
          />
          <StatTile
            label={t("overview.stat_devices")}
            value={maxDevices > 0 ? `${deviceCount}/${maxDevices}` : String(deviceCount)}
            icon={Monitor}
            progress={maxDevices > 0 ? deviceProgress : undefined}
          />
          <StatTile
            label={t("overview.stat_staff")}
            value={String(account?.staffCount ?? 0)}
            icon={Users}
          />
          <StatTile
            label={t("overview.stat_license")}
            value={String(activeVenues)}
            icon={Shield}
            badge={licenseActive ? t("portal.active") : undefined}
          />
        </div>

        <div className="mt-4 grid grid-cols-1 gap-4 xl:grid-cols-3">
          <section className={cn(card, "p-5")}>
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-[15px] font-semibold text-slate-900">{t("overview.my_venues")}</h2>
              <Link to="/dashboard/business-settings" className="inline-flex items-center text-[12px] font-semibold text-[#ef2436]">
                {t("overview.view_all")}
                <ArrowRight className="ml-1 size-3.5" />
              </Link>
            </div>
            <ul className="mt-4 space-y-3">
              {(account?.venues ?? []).slice(0, 4).map((venue) => (
                <li key={venue.id}>
                  <button
                    type="button"
                    onClick={() => void selectVenue(venue.id)}
                    className="flex w-full items-center gap-3 rounded-2xl px-1 py-1 text-left hover:bg-slate-50"
                  >
                    <span className="flex size-14 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-rose-50 to-slate-100 text-[#ef2436]">
                      <Building2 className="size-5" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="flex items-center gap-2">
                        <span className="truncate text-sm font-semibold text-slate-900">{venue.name}</span>
                        {venue.active ? (
                          <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-600">
                            <span className="size-1.5 rounded-full bg-emerald-500" />
                            {t("portal.active")}
                          </span>
                        ) : null}
                      </span>
                      <span className="mt-0.5 block truncate text-[12px] text-slate-400">
                        {venue.address || t("portal.no_address")}
                      </span>
                    </span>
                    <span className="flex shrink-0 items-center gap-3 text-[12px] font-medium text-slate-400">
                      <span className="inline-flex items-center gap-1">
                        <Monitor className="size-3.5" />
                        {venue.deviceCount}
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <Users className="size-3.5" />
                        {venue.staffCount}
                      </span>
                    </span>
                  </button>
                </li>
              ))}
              {(account?.venues.length ?? 0) === 0 ? (
                <li className="rounded-2xl border border-dashed border-slate-200 px-4 py-8 text-center text-sm text-slate-500">
                  {t("overview.no_venues_list")}
                </li>
              ) : null}
            </ul>
          </section>

          <section className={cn(card, "flex flex-col p-5")}>
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="flex size-8 items-center justify-center rounded-xl bg-rose-50 text-[#ef2436]">
                  <Shield className="size-4" />
                </span>
                <h2 className="text-[15px] font-semibold text-slate-900">{t("portal.nav_license")}</h2>
              </div>
              {restaurant ? (
                <span className="rounded-full bg-rose-50 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-[#ef2436]">
                  {planTitle(restaurant.plan, t).replace("VyntexPOS ", "")}
                </span>
              ) : null}
            </div>
            <p className="mt-4 text-base font-semibold text-slate-900">
              {restaurant ? planTitle(restaurant.plan, t) : "VyntexPOS"}
            </p>
            <p className="mt-1 text-[13px] text-slate-500">{t("portal.plan_line")}</p>
            <div className="mt-5">
              <div className="flex items-center justify-between text-[12px]">
                <span className="text-slate-400">{t("portal.licenses_used")}</span>
                <span className="font-semibold text-slate-700">{licenseSeats}</span>
              </div>
              <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-slate-100">
                <div
                  className="h-full rounded-full bg-[#ef2436]"
                  style={{ width: `${Math.max(maxDevices > 0 ? 4 : 0, Math.min(100, deviceProgress))}%` }}
                />
              </div>
            </div>
            {expiryLabel ? (
              <p className="mt-4 text-[13px] text-slate-500">
                {t("portal.until")} <span className="font-semibold text-slate-800">{expiryLabel}</span>
              </p>
            ) : null}
            <Button asChild className="mt-auto h-10 rounded-xl bg-[#ef2436] text-white hover:bg-[#d31028]">
              <Link to={restaurant ? "/dashboard/billing" : "/dashboard/get-started"}>
                {restaurant ? t("portal.manage_subscription") : t("overview.activate_license")}
                <ArrowRight className="ml-1.5 size-4" />
              </Link>
            </Button>
          </section>

          <section className={cn(card, "p-5")}>
            <div className="flex items-center gap-2">
              <span className="flex size-8 items-center justify-center rounded-xl bg-rose-50 text-[#ef2436]">
                <Activity className="size-4" />
              </span>
              <h2 className="text-[15px] font-semibold text-slate-900">{t("overview.system_status")}</h2>
            </div>
            <div className="mt-4 flex items-start gap-3 rounded-2xl bg-emerald-50/70 px-3 py-3">
              <CheckCircle2 className={cn("mt-0.5 size-5 shrink-0", systemOk === false ? "text-amber-500" : "text-emerald-500")} />
              <div>
                <p className="text-sm font-semibold text-slate-900">
                  {systemOk === null
                    ? t("overview.system_checking")
                    : systemOk
                      ? t("overview.system_ok_title")
                      : t("overview.system_degraded_title")}
                </p>
                <p className="mt-0.5 text-[12px] text-slate-500">
                  {systemOk === false ? t("overview.system_degraded_body", { count: services?.filter((s) => !s.operational).length ?? 0 }) : t("overview.system_ok_body")}
                </p>
              </div>
            </div>
            <ul className="mt-4 space-y-3">
              {serviceRows.map((row) => {
                const item = services?.find((s) => s.key === row.key);
                const online = item ? item.operational : null;
                return (
                  <li key={row.key} className="flex items-center justify-between text-[13px]">
                    <span className="inline-flex items-center gap-2 text-slate-600">
                      <span
                        className={cn(
                          "size-2 rounded-full",
                          online === null ? "bg-slate-300" : online ? "bg-emerald-500" : "bg-amber-500",
                        )}
                      />
                      {row.label}
                    </span>
                    <span
                      className={cn(
                        "font-medium",
                        online === null ? "text-slate-400" : online ? "text-emerald-600" : "text-amber-600",
                      )}
                    >
                      {online === null ? "…" : online ? t("portal.online") : t("portal.offline")}
                    </span>
                  </li>
                );
              })}
            </ul>
          </section>
        </div>

        <div className="mt-4 grid grid-cols-1 gap-4 xl:grid-cols-3">
          <section className={cn(card, "p-5")}>
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-[15px] font-semibold text-slate-900">{t("activity.title")}</h2>
              <Link to="/dashboard/settings" className="inline-flex items-center text-[12px] font-semibold text-[#ef2436]">
                {t("overview.view_all")}
                <ArrowRight className="ml-1 size-3.5" />
              </Link>
            </div>
            {activity.length === 0 ? (
              <p className="mt-4 text-[13px] leading-relaxed text-slate-500">{t("activity.empty")}</p>
            ) : (
              <ul className="relative mt-4 space-y-4 pl-1 before:absolute before:bottom-2 before:left-[7px] before:top-2 before:w-px before:bg-rose-100">
                {activity.slice(0, 4).map((item) => (
                  <li key={item.id} className="relative flex gap-3">
                    <span className="relative z-10 mt-1 size-3.5 shrink-0 rounded-full border-2 border-white bg-[#ef2436]" />
                    <div className="min-w-0">
                      <p className="truncate text-[13px] font-semibold capitalize text-slate-800">
                        {item.action.replace(/_/g, " ")}
                      </p>
                      {item.details ? <p className="truncate text-[12px] text-slate-500">{item.details}</p> : null}
                      <p className="mt-0.5 text-[11px] text-slate-400">
                        {activityWhen(item.createdAt, dateLocale, t("portal.today"))}
                      </p>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section id="updates" className={cn(card, "relative overflow-hidden p-5")}>
            <div className="flex items-start justify-between gap-3">
              <div>
                <div className="flex items-center gap-2">
                  <span className="flex size-8 items-center justify-center rounded-xl bg-rose-50 text-[#ef2436]">
                    <Download className="size-4" />
                  </span>
                  <h2 className="text-[15px] font-semibold text-slate-900">{t("portal.update_heading")}</h2>
                </div>
                <span className="mt-3 inline-flex rounded-full bg-rose-50 px-2 py-0.5 text-[10px] font-bold text-[#ef2436]">
                  v{versionLabel}
                </span>
                <p className="mt-2 text-[13px] text-slate-500">{t("portal.update_sub")}</p>
              </div>
              <LaptopArt />
            </div>
            <ul className="mt-3 space-y-2">
              {[t("overview.update_changelog_1"), t("overview.update_changelog_2"), t("overview.update_changelog_3")].map((line) => (
                <li key={line} className="flex items-start gap-2 text-[12px] text-slate-600">
                  <CheckCircle2 className="mt-0.5 size-3.5 shrink-0 text-emerald-500" />
                  {line}
                </li>
              ))}
            </ul>
            <div className="mt-4 flex flex-wrap items-center gap-3">
              <Button
                type="button"
                onClick={() => openInstallerDownload(installerUrlX64, "x64")}
                className="h-10 rounded-xl bg-[#ef2436] px-4 text-white hover:bg-[#d31028]"
              >
                <Download className="mr-1.5 size-4" />
                {t("portal.update_now")}
              </Button>
              <Link to="/dashboard/downloads" className="text-[12px] font-semibold text-slate-500 hover:text-slate-800">
                {t("overview.whats_new")}
              </Link>
            </div>
          </section>

          <section className={cn(card, "p-5")}>
            <div className="flex items-center gap-2">
              <span className="flex size-8 items-center justify-center rounded-xl bg-rose-50 text-[#ef2436]">
                <Download className="size-4" />
              </span>
              <h2 className="text-[15px] font-semibold text-slate-900">{t("portal.download_title")}</h2>
            </div>
            <p className="mt-2 text-[13px] text-slate-500">{t("portal.download_sub")}</p>
            <div className="mt-4 space-y-2">
              <button
                type="button"
                onClick={() => openInstallerDownload(installerUrlX64, "x64")}
                className="flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-[#ef2436] text-sm font-semibold text-white hover:bg-[#d31028]"
              >
                <Monitor className="size-4" />
                Windows
              </button>
              <button
                type="button"
                onClick={() => toast.message(t("install.tab_mac_soon"))}
                className="flex h-11 w-full items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white text-sm font-semibold text-slate-700 hover:bg-slate-50"
              >
                macOS
              </button>
              <button
                type="button"
                onClick={() => toast.message(t("install.tab_android_soon"))}
                className="flex h-11 w-full items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white text-sm font-semibold text-slate-700 hover:bg-slate-50"
              >
                <Smartphone className="size-4" />
                Android
              </button>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}


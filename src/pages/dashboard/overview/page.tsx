import { useEffect, useMemo, useState, type ReactNode } from "react";
import { Link, useSearchParams } from "react-router-dom";
import type { LucideIcon } from "lucide-react";
import {
  ArrowRight,
  BarChart3,
  Building2,
  CheckCircle2,
  ChevronRight,
  Clock3,
  Layers,
  MapPin,
  Monitor,
  PieChart,
  Printer,
  Settings,
  Activity,
  Armchair,
  PackagePlus,
  UserPlus,
  Users,
  Zap,
} from "lucide-react";
import { Button } from "@/components/ui/button.tsx";
import { Skeleton } from "@/components/ui/skeleton.tsx";
import { cn } from "@/lib/utils.ts";
import { dashboardDateLocale } from "@/lib/dashboard-i18n.ts";
import {
  fetchDashboardRecentActivity,
  fetchDashboardSalesOverview,
  fetchDashboardVenueSummary,
  parseRegisteredDeviceIds,
  type DashboardActivityItem,
  type DashboardSalesOverview,
  type DashboardSalesRange,
  type DashboardVenueSummary,
} from "@/lib/dashboard-overview-data.ts";
import {
  fetchAllRestaurantsOwnedBySession,
  type OwnedRestaurantRow,
} from "@/lib/supabase-pos/phone-pos-session.ts";
import {
  fetchDashboardPosDevices,
  type DashboardPosDevice,
} from "@/lib/supabase-pos/device-presence.ts";
import { checkVyntexServices, type ServiceHealth } from "@/lib/system-status.ts";
import {
  setDashboardRestaurantId,
  useDashboardRestaurant,
} from "@/hooks/use-dashboard-restaurant.ts";
import { useDashboardLocale } from "@/pages/dashboard/_components/dashboard-locale-context.tsx";
import {
  DashboardHeaderLeading,
  PortalHills,
  PortalTopBar,
  portalCard as card,
  portalShell as shell,
} from "@/pages/dashboard/_components/portal-chrome.tsx";

const ONLINE_WINDOW_MS = 2 * 60 * 1000;

function isDeviceOnline(device: DashboardPosDevice) {
  return (
    !device.disconnected_at &&
    Date.now() - new Date(device.last_seen_at).getTime() <= ONLINE_WINDOW_MS
  );
}

function activityWhen(iso: string, locale: string, todayLabel: string) {
  const d = new Date(iso);
  if (!Number.isFinite(d.getTime())) return "";
  const time = d.toLocaleTimeString(locale, { hour: "2-digit", minute: "2-digit" });
  if (d.toDateString() === new Date().toDateString()) return `${todayLabel}, ${time}`;
  return d.toLocaleString(locale, { weekday: "short", hour: "2-digit", minute: "2-digit" });
}

function formatMoney(value: number, currency: string | undefined, locale: string) {
  try {
    return new Intl.NumberFormat(locale, {
      style: "currency",
      currency: currency || "EUR",
      maximumFractionDigits: 0,
    }).format(value);
  } catch {
    return `${Math.round(value)} ${currency ?? ""}`.trim();
  }
}

/** Smooth path through points using cardinal-style cubic segments. */
function smoothPath(points: Array<[number, number]>) {
  if (points.length === 0) return "";
  let d = `M${points[0][0]} ${points[0][1]}`;
  for (let i = 0; i < points.length - 1; i++) {
    const [x0, y0] = points[i - 1] ?? points[i];
    const [x1, y1] = points[i];
    const [x2, y2] = points[i + 1];
    const [x3, y3] = points[i + 2] ?? points[i + 1];
    const c1x = x1 + (x2 - x0) / 6;
    const c1y = y1 + (y2 - y0) / 6;
    const c2x = x2 - (x3 - x1) / 6;
    const c2y = y2 - (y3 - y1) / 6;
    d += ` C${c1x} ${c1y} ${c2x} ${c2y} ${x2} ${y2}`;
  }
  return d;
}

function IconTile({ icon: Icon, className }: { icon: LucideIcon; className?: string }) {
  return (
    <span className={cn("flex size-11 shrink-0 items-center justify-center rounded-2xl bg-rose-50 text-[#ef2436]", className)}>
      <Icon className="size-5" strokeWidth={1.7} />
    </span>
  );
}

function CardTitle({
  icon: Icon,
  title,
  action,
}: {
  icon: LucideIcon;
  title: string;
  action?: ReactNode;
}) {
  return (
    <div className="flex items-center justify-between gap-2">
      <div className="flex items-center gap-2">
        <Icon className="size-[18px] text-[#ef2436]" strokeWidth={1.8} />
        <h2 className="text-[15px] font-semibold text-slate-900">{title}</h2>
      </div>
      {action}
    </div>
  );
}

function MetricCard({ label, value, icon }: { label: string; value: string; icon: LucideIcon }) {
  return (
    <div className={cn(card, "flex items-center gap-3.5 p-4")}>
      <IconTile icon={icon} className="size-12" />
      <div className="min-w-0">
        <p className="text-[13px] font-semibold text-slate-700">{label}</p>
        <p className="mt-0.5 text-[1.75rem] font-bold leading-none tracking-tight text-slate-900">{value}</p>
      </div>
    </div>
  );
}

function SalesChart({
  overview,
  range,
  locale,
}: {
  overview: DashboardSalesOverview;
  range: DashboardSalesRange;
  locale: string;
}) {
  const width = 600;
  const height = 150;
  const pad = 8;
  const max = Math.max(...overview.points, 0);
  const coords = overview.points.map((value, i): [number, number] => [
    (i / Math.max(1, overview.points.length - 1)) * width,
    max > 0 ? height - pad - (value / max) * (height - pad * 2) : height - pad,
  ]);
  const line = smoothPath(coords);
  const area = `${line} L${width} ${height} L0 ${height} Z`;
  const peakIndex = max > 0 ? overview.points.indexOf(max) : -1;
  const labels = overview.bucketStarts
    .map((iso, i) => ({ i, d: new Date(iso) }))
    .filter(({ i }) => (range === "today" ? i % 3 === 0 : true))
    .map(({ i, d }) => ({
      i,
      text:
        range === "today"
          ? d.toLocaleTimeString(locale, { hour: "2-digit", minute: "2-digit" })
          : d.toLocaleDateString(locale, { weekday: "short" }),
    }));

  return (
    <div className="mt-4">
      <svg viewBox={`0 0 ${width} ${height}`} className="h-40 w-full overflow-visible" preserveAspectRatio="none">
        <defs>
          <linearGradient id="ovSalesFill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#ef2436" stopOpacity="0.28" />
            <stop offset="1" stopColor="#ef2436" stopOpacity="0.02" />
          </linearGradient>
        </defs>
        {[0.25, 0.5, 0.75].map((f) => (
          <line key={f} x1="0" x2={width} y1={height * f} y2={height * f} stroke="#f1f5f9" strokeWidth="1" />
        ))}
        <path d={area} fill="url(#ovSalesFill)" />
        <path d={line} fill="none" stroke="#ef2436" strokeWidth="2.4" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
        {peakIndex >= 0 ? (
          <circle cx={coords[peakIndex][0]} cy={coords[peakIndex][1]} r="4.5" fill="#ef2436" stroke="#fff" strokeWidth="2" vectorEffect="non-scaling-stroke" />
        ) : null}
      </svg>
      <div className="relative mt-2 h-4 text-[11px] text-slate-400">
        {labels.map(({ i, text }) => (
          <span
            key={i}
            className="absolute -translate-x-1/2 whitespace-nowrap first:translate-x-0"
            style={{ left: `${(i / Math.max(1, overview.points.length - 1)) * 100}%` }}
          >
            {text}
          </span>
        ))}
      </div>
    </div>
  );
}

function OrdersDonut({
  segments,
  total,
  totalLabel,
}: {
  segments: Array<{ label: string; value: number; color: string }>;
  total: number;
  totalLabel: string;
}) {
  const radius = 52;
  const circumference = 2 * Math.PI * radius;
  const sum = segments.reduce((s, x) => s + x.value, 0);
  let offset = 0;
  return (
    <div className="mt-4 flex flex-col items-center gap-5 sm:flex-row">
      <div className="relative size-40 shrink-0">
        <svg viewBox="0 0 140 140" className="size-full -rotate-90">
          <circle cx="70" cy="70" r={radius} fill="none" stroke="#fde7ea" strokeWidth="18" />
          {sum > 0
            ? segments.map((seg) => {
                const length = (seg.value / sum) * circumference;
                const el = (
                  <circle
                    key={seg.label}
                    cx="70"
                    cy="70"
                    r={radius}
                    fill="none"
                    stroke={seg.color}
                    strokeWidth="18"
                    strokeDasharray={`${length} ${circumference - length}`}
                    strokeDashoffset={-offset}
                  />
                );
                offset += length;
                return el;
              })
            : null}
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <span className="text-[1.6rem] font-bold leading-none text-slate-900">{total}</span>
          <span className="mt-1 text-[11px] text-slate-400">{totalLabel}</span>
        </div>
      </div>
      <ul className="w-full space-y-3">
        {segments.map((seg) => (
          <li key={seg.label} className="flex items-center justify-between text-[13px]">
            <span className="inline-flex items-center gap-2 text-slate-600">
              <span className="size-2 rounded-full" style={{ backgroundColor: seg.color }} />
              {seg.label}
            </span>
            <span className="font-semibold text-slate-800">
              {sum > 0 ? `${Math.round((seg.value / sum) * 100)}%` : "0%"}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

export default function DashboardOverviewPage() {
  const { restaurant, refresh } = useDashboardRestaurant();
  const { t, lang } = useDashboardLocale();
  const locale = dashboardDateLocale(lang);
  const [venues, setVenues] = useState<OwnedRestaurantRow[]>([]);
  const [summary, setSummary] = useState<DashboardVenueSummary | null>(null);
  const [devices, setDevices] = useState<DashboardPosDevice[] | null>(null);
  const [activity, setActivity] = useState<DashboardActivityItem[]>([]);
  const [services, setServices] = useState<ServiceHealth[] | null>(null);
  const [range, setRange] = useState<DashboardSalesRange>("today");
  const [sales, setSales] = useState<DashboardSalesOverview | null>(null);
  const [searchParams, setSearchParams] = useSearchParams();

  const restaurantId = restaurant?.id;
  const allMode = searchParams.get("venue") === "all" && venues.length > 1;
  const scopeIds = useMemo(
    () => (allMode ? venues.map((v) => v.id) : restaurantId ? [restaurantId] : []),
    [allMode, venues, restaurantId],
  );
  const scopeKey = scopeIds.join(",");
  const venueNames = useMemo(() => new Map(venues.map((v) => [v.id, v.name])), [venues]);

  useEffect(() => {
    void fetchAllRestaurantsOwnedBySession().then(setVenues);
    void checkVyntexServices()
      .then(setServices)
      .catch(() => setServices(null));
  }, []);

  useEffect(() => {
    if (!scopeKey) return;
    const ids = scopeKey.split(",");
    let cancelled = false;
    setSummary(null);
    setDevices(null);
    void fetchDashboardVenueSummary(ids).then((s) => !cancelled && setSummary(s));
    void fetchDashboardRecentActivity(ids, 4).then((a) => !cancelled && setActivity(a));
    void fetchDashboardPosDevices(ids)
      .then((rows) => !cancelled && setDevices(rows.filter((d) => !d.disconnected_at)))
      .catch(() => {
        if (cancelled) return;
        if (allMode || !restaurant || !restaurantId) {
          setDevices([]);
          return;
        }
        setDevices(
          restaurant.registeredDeviceIds.map((deviceId, index) => ({
            id: `${restaurantId}:${deviceId}`,
            restaurant_id: restaurantId,
            device_id: deviceId,
            display_name: `POS-${String(index + 1).padStart(2, "0")}`,
            location_name: null,
            os: null,
            app_version: null,
            ip_address: null,
            first_seen_at: new Date(0).toISOString(),
            last_seen_at: new Date(0).toISOString(),
            last_sync_at: null,
            disconnected_at: null,
          })),
        );
      });
    return () => {
      cancelled = true;
    };
  }, [scopeKey, allMode, restaurantId, restaurant]);

  useEffect(() => {
    if (!scopeKey) return;
    let cancelled = false;
    setSales(null);
    void fetchDashboardSalesOverview(scopeKey.split(","), range).then((s) => !cancelled && setSales(s));
    return () => {
      cancelled = true;
    };
  }, [scopeKey, range]);

  const selectVenue = async (id: string) => {
    if (id === "all") {
      setSearchParams({ venue: "all" });
      return;
    }
    setSearchParams({});
    setDashboardRestaurantId(id);
    await refresh();
  };

  const venueRanking = useMemo(
    () =>
      venues
        .map((v) => ({ id: v.id, name: v.name, ...(sales?.byRestaurant[v.id] ?? { revenue: 0, orders: 0 }) }))
        .sort((a, b) => b.revenue - a.revenue),
    [venues, sales],
  );
  const topRevenue = venueRanking[0]?.revenue ?? 0;
  const activeVenueCount = venues.filter((v) => v.license_status === "active").length;

  const venueRow = venues.find((v) => v.id === restaurantId);
  const address = restaurant?.address?.trim() || venueRow?.address?.trim() || "";
  const licenseActive = restaurant?.licenseStatus === "active";
  const deviceRows = devices ?? [];
  const deviceCount =
    devices !== null
      ? deviceRows.length
      : restaurant
        ? parseRegisteredDeviceIds(restaurant.registeredDeviceIds, restaurant.deviceId).length
        : 0;
  const allOnline = services ? services.every((s) => s.operational) : null;

  const orderSegments = useMemo(
    () => [
      { label: t("portal.ov_at_table"), value: sales?.tableOrders ?? 0, color: "#ef2436" },
      { label: t("portal.ov_counter"), value: sales?.counterOrders ?? 0, color: "#fb7185" },
      { label: t("portal.ov_cancelled"), value: sales?.cancelledOrders ?? 0, color: "#fecdd3" },
    ],
    [sales, t],
  );

  const serviceRows = [
    { key: "pos" as const, label: t("portal.ov_pos_server") },
    { key: "api" as const, label: t("portal.database") },
    { key: "cloud" as const, label: t("portal.cloud") },
    { key: "authentication" as const, label: t("portal.ov_auth") },
  ];

  const quickActions = [
    { label: t("portal.ov_add_product"), icon: PackagePlus, to: "/pos" },
    { label: t("portal.ov_add_user"), icon: UserPlus, to: "/dashboard/team-access" },
    { label: t("portal.ov_printer"), icon: Printer, to: "/pos" },
    {
      label: t("portal.ov_venue_settings"),
      icon: Settings,
      to: restaurantId && !allMode ? `/dashboard/business-settings/${restaurantId}` : "/dashboard/business-settings",
    },
  ];

  if (restaurant === undefined) {
    return (
      <div className={cn(shell, "space-y-4")}>
        <Skeleton className="h-16 w-80 rounded-2xl" />
        <div className="grid gap-3 xl:grid-cols-6">
          {Array.from({ length: 5 }).map((_, i) => (
            <Skeleton key={i} className={cn("h-28 rounded-[1.35rem]", i === 0 && "xl:col-span-2")} />
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-full w-full bg-[#f4f6fb] text-slate-900">
      <DashboardHeaderLeading>
        <PortalTopBar
          className="mb-0"
          venues={[
            ...(venues.length > 1 ? [{ id: "all", name: t("portal.all_venues") }] : []),
            ...venues.map((v) => ({ id: v.id, name: v.name })),
          ]}
          venueLabel={allMode ? t("portal.all_venues") : (restaurant?.name ?? t("overview.no_venue_yet"))}
          selectedVenueId={allMode ? "all" : restaurant?.id}
          onSelectVenue={(id) => void selectVenue(id)}
          statusOk={allOnline}
          statusOkLabel={t("portal.ov_online")}
          statusBadLabel={t("portal.system_attention")}
        />
      </DashboardHeaderLeading>
      <div className={shell}>
        <section className="relative mb-5 min-h-[6.5rem] py-4">
          <PortalHills />
          <div className="relative flex items-center gap-3.5">
            <IconTile icon={BarChart3} className="size-12 bg-white shadow-sm ring-1 ring-slate-200/70" />
            <div>
              <h1 className="text-[1.65rem] font-bold tracking-tight text-slate-900 sm:text-[1.85rem]">
                {t("portal.ov_title")}
              </h1>
              <p className="mt-0.5 text-sm text-slate-500">{t("portal.ov_subtitle")}</p>
            </div>
          </div>
        </section>

        {!restaurant ? (
          <div className={cn(card, "flex flex-col items-center gap-4 px-6 py-14 text-center")}>
            <IconTile icon={Building2} className="size-14" />
            <p className="max-w-sm text-sm text-slate-500">{t("portal.ov_no_venue")}</p>
            <Button asChild className="h-10 rounded-xl bg-[#ef2436] px-5 text-white hover:bg-[#d31028]">
              <Link to="/dashboard/get-started">{t("overview.activate_license")}</Link>
            </Button>
          </div>
        ) : (
          <>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-6">
              {allMode ? (
                <Link
                  to="/dashboard/business-settings"
                  className={cn(card, "group flex items-center gap-4 p-3 sm:col-span-2")}
                >
                  <span className="flex h-24 w-32 shrink-0 items-center justify-center overflow-hidden rounded-2xl bg-gradient-to-br from-rose-100 via-rose-50 to-slate-100">
                    <Layers className="size-9 text-[#ef2436]/70" strokeWidth={1.4} />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-lg font-bold text-slate-900">{t("portal.all_venues")}</span>
                    <span className="mt-1 flex items-center gap-1 truncate text-[12px] text-slate-500">
                      <Building2 className="size-3.5 shrink-0 text-[#ef2436]" />
                      {t("portal.ov_venue_count", { count: venues.length })}
                    </span>
                    <span className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-2.5 py-1 text-[11px] font-semibold text-emerald-600">
                      <CheckCircle2 className="size-3.5" />
                      {t("portal.ov_active_count", { count: activeVenueCount })}
                    </span>
                  </span>
                  <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-rose-50 text-[#ef2436] transition-transform group-hover:translate-x-0.5">
                    <ChevronRight className="size-4" />
                  </span>
                </Link>
              ) : (
              <Link
                to={`/dashboard/business-settings/${restaurant.id}`}
                className={cn(card, "group flex items-center gap-4 p-3 sm:col-span-2")}
              >
                <span className="flex h-24 w-32 shrink-0 items-center justify-center overflow-hidden rounded-2xl bg-gradient-to-br from-rose-100 via-rose-50 to-slate-100">
                  <Building2 className="size-9 text-[#ef2436]/70" strokeWidth={1.4} />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-lg font-bold text-slate-900">{restaurant.name}</span>
                  <span className="mt-1 flex items-center gap-1 truncate text-[12px] text-slate-500">
                    <MapPin className="size-3.5 shrink-0 text-[#ef2436]" />
                    {address || t("portal.no_address")}
                  </span>
                  <span
                    className={cn(
                      "mt-3 inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-semibold",
                      licenseActive ? "bg-emerald-50 text-emerald-600" : "bg-slate-100 text-slate-500",
                    )}
                  >
                    <CheckCircle2 className="size-3.5" />
                    {licenseActive ? t("portal.active") : t("portal.subscription_inactive")}
                  </span>
                </span>
                <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-rose-50 text-[#ef2436] transition-transform group-hover:translate-x-0.5">
                  <ChevronRight className="size-4" />
                </span>
              </Link>
              )}
              <MetricCard label={t("overview.stat_devices")} value={String(deviceCount)} icon={Monitor} />
              <MetricCard label={t("overview.stat_staff")} value={summary ? String(summary.staff) : "—"} icon={Users} />
              <MetricCard label={t("portal.ov_products")} value={summary ? String(summary.products) : "—"} icon={Layers} />
              <MetricCard label={t("portal.ov_tables")} value={summary ? String(summary.tables) : "—"} icon={Armchair} />
            </div>

            <div className="mt-4 grid grid-cols-1 gap-4 xl:grid-cols-12">
              <section className={cn(card, "p-5 xl:col-span-5")}>
                <CardTitle
                  icon={BarChart3}
                  title={t("portal.ov_sales_title")}
                  action={
                    <div className="flex rounded-xl bg-slate-100/80 p-0.5 text-[12px] font-semibold">
                      {(["today", "week"] as const).map((r) => (
                        <button
                          key={r}
                          type="button"
                          onClick={() => setRange(r)}
                          className={cn(
                            "rounded-[0.6rem] px-2.5 py-1 transition-colors",
                            range === r ? "bg-white text-slate-900 shadow-sm" : "text-slate-500 hover:text-slate-800",
                          )}
                        >
                          {r === "today" ? t("portal.ov_today") : t("portal.ov_week")}
                        </button>
                      ))}
                    </div>
                  }
                />
                {sales ? (
                  <>
                    <p className="mt-3 text-[12px] text-slate-400">
                      {t("portal.ov_revenue")}{" "}
                      <span className="text-base font-bold text-slate-900">
                        {formatMoney(sales.revenue, restaurant.currency, locale)}
                      </span>
                    </p>
                    <SalesChart overview={sales} range={range} locale={locale} />
                    {sales.orders === 0 ? (
                      <p className="mt-2 text-center text-[12px] text-slate-400">{t("portal.ov_no_sales")}</p>
                    ) : null}
                  </>
                ) : (
                  <Skeleton className="mt-4 h-48 rounded-2xl" />
                )}
              </section>

              <section className={cn(card, "p-5 xl:col-span-4")}>
                <CardTitle icon={PieChart} title={t("portal.ov_orders_title")} />
                {sales ? (
                  <OrdersDonut
                    segments={orderSegments}
                    total={sales.orders + sales.cancelledOrders}
                    totalLabel={t("portal.ov_orders_total")}
                  />
                ) : (
                  <Skeleton className="mt-4 h-40 rounded-2xl" />
                )}
              </section>

              <section className={cn(card, "p-5 xl:col-span-3")}>
                <CardTitle icon={Activity} title={t("portal.ov_services_title")} />
                <ul className="mt-4 space-y-3.5">
                  {serviceRows.map((row) => {
                    const item = services?.find((s) => s.key === row.key);
                    const online = item ? item.operational : null;
                    return (
                      <li key={row.key} className="flex items-center justify-between gap-2 text-[13px]">
                        <span className="inline-flex items-center gap-2 text-slate-700">
                          <CheckCircle2
                            className={cn(
                              "size-4",
                              online === null ? "text-slate-300" : online ? "text-emerald-500" : "text-amber-500",
                            )}
                          />
                          {row.label}
                        </span>
                        <span
                          className={cn(
                            "rounded-full px-2.5 py-0.5 text-[11px] font-semibold",
                            online === null
                              ? "bg-slate-100 text-slate-400"
                              : online
                                ? "bg-emerald-50 text-emerald-600"
                                : "bg-amber-50 text-amber-600",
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

            {allMode ? (
              <section className={cn(card, "mt-4 p-5")}>
                <CardTitle
                  icon={Building2}
                  title={t("portal.ov_by_venue_title")}
                  action={
                    <span className="text-[12px] font-medium text-slate-400">
                      {range === "today" ? t("portal.ov_today") : t("portal.ov_week")}
                    </span>
                  }
                />
                {sales ? (
                  <ul className="mt-4 grid grid-cols-1 gap-x-8 gap-y-3 lg:grid-cols-2">
                    {venueRanking.map((row) => (
                      <li key={row.id}>
                        <button
                          type="button"
                          onClick={() => void selectVenue(row.id)}
                          className="group w-full rounded-xl px-2 py-1.5 text-left transition-colors hover:bg-slate-50"
                        >
                          <span className="flex items-center justify-between gap-3 text-[13px]">
                            <span className="min-w-0 truncate font-semibold text-slate-800 group-hover:text-[#ef2436]">
                              {row.name}
                            </span>
                            <span className="shrink-0 text-slate-500">
                              {t("portal.ov_orders_count", { count: row.orders })}
                              <span className="ml-3 font-bold text-slate-900">
                                {formatMoney(row.revenue, restaurant.currency, locale)}
                              </span>
                            </span>
                          </span>
                          <span className="mt-1.5 block h-1.5 overflow-hidden rounded-full bg-rose-50">
                            <span
                              className="block h-full rounded-full bg-[#ef2436]"
                              style={{ width: `${topRevenue > 0 ? (row.revenue / topRevenue) * 100 : 0}%` }}
                            />
                          </span>
                        </button>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <Skeleton className="mt-4 h-32 rounded-2xl" />
                )}
              </section>
            ) : null}

            <div className="mt-4 grid grid-cols-1 gap-4 xl:grid-cols-3">
              <section className={cn(card, "p-5")}>
                <CardTitle
                  icon={Monitor}
                  title={t("portal.ov_devices_title")}
                  action={
                    <Link to="/dashboard/devices" className="inline-flex items-center text-[12px] font-semibold text-[#ef2436]">
                      {t("portal.ov_manage_devices")}
                      <ArrowRight className="ml-1 size-3.5" />
                    </Link>
                  }
                />
                {devices === null ? (
                  <Skeleton className="mt-4 h-40 rounded-2xl" />
                ) : deviceRows.length === 0 ? (
                  <p className="mt-4 text-[13px] text-slate-500">{t("portal.ov_no_devices")}</p>
                ) : (
                  <ul className="mt-3 divide-y divide-slate-100">
                    {deviceRows.slice(0, 4).map((device) => {
                      const online = isDeviceOnline(device);
                      return (
                        <li key={device.id}>
                          <Link to="/dashboard/devices" className="flex items-center gap-3 py-2.5">
                            <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-rose-50 text-[#ef2436]">
                              <Monitor className="size-4" />
                            </span>
                            <span className="min-w-0 flex-1">
                              <span className="block truncate text-[13px] font-semibold text-slate-900">
                                {device.display_name}
                              </span>
                              <span className="block truncate text-[11px] text-slate-400">
                                {allMode
                                  ? venueNames.get(device.restaurant_id) ?? "—"
                                  : device.location_name || device.os || "—"}
                              </span>
                            </span>
                            <span
                              className={cn(
                                "rounded-full px-2.5 py-0.5 text-[11px] font-semibold",
                                online ? "bg-emerald-50 text-emerald-600" : "bg-slate-100 text-slate-500",
                              )}
                            >
                              {online ? t("portal.ov_online") : t("portal.ov_offline")}
                            </span>
                            <ChevronRight className="size-4 shrink-0 text-slate-400" />
                          </Link>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </section>

              <section className={cn(card, "p-5")}>
                <CardTitle
                  icon={Clock3}
                  title={t("activity.title")}
                  action={
                    <Link to="/dashboard/settings" className="inline-flex items-center text-[12px] font-semibold text-[#ef2436]">
                      {t("overview.view_all")}
                      <ArrowRight className="ml-1 size-3.5" />
                    </Link>
                  }
                />
                {activity.length === 0 ? (
                  <p className="mt-4 text-[13px] leading-relaxed text-slate-500">{t("activity.empty")}</p>
                ) : (
                  <ul className="relative mt-4 space-y-4 pl-1 before:absolute before:bottom-2 before:left-[7px] before:top-2 before:w-px before:bg-rose-100">
                    {activity.map((item) => (
                      <li key={item.id} className="relative flex gap-3">
                        <span className="relative z-10 mt-1.5 size-3.5 shrink-0 rounded-full border-2 border-white bg-[#ef2436]" />
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-[13px] font-semibold capitalize text-slate-800">
                            {item.action.replace(/_/g, " ")}
                          </p>
                          {item.details ? <p className="truncate text-[12px] text-slate-500">{item.details}</p> : null}
                          {allMode ? (
                            <p className="truncate text-[11px] font-medium text-[#ef2436]">
                              {venueNames.get(item.restaurantId) ?? ""}
                            </p>
                          ) : null}
                        </div>
                        <span className="shrink-0 text-[11px] text-slate-400">
                          {activityWhen(item.createdAt, locale, t("portal.today"))}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </section>

              <section className={cn(card, "p-5")}>
                <CardTitle icon={Zap} title={t("portal.ov_quick_title")} />
                <div className="mt-4 grid grid-cols-2 gap-3">
                  {quickActions.map((action) => (
                    <Link
                      key={action.label}
                      to={action.to}
                      className="flex flex-col items-center justify-center gap-2.5 rounded-2xl bg-rose-50/60 px-3 py-5 text-center ring-1 ring-rose-100 transition-colors hover:bg-rose-50"
                    >
                      <span className="flex size-10 items-center justify-center rounded-xl bg-white text-[#ef2436] shadow-sm">
                        <action.icon className="size-[18px]" strokeWidth={1.8} />
                      </span>
                      <span className="text-[12px] font-semibold text-slate-700">{action.label}</span>
                    </Link>
                  ))}
                </div>
              </section>
            </div>
          </>
        )}
      </div>
    </div>
  );
}

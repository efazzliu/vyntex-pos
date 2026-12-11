import { useEffect, useMemo, useState, type ReactNode } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import type { LucideIcon } from "lucide-react";
import {
  Activity,
  ArrowRight,
  Building2,
  CalendarDays,
  Check,
  ChevronDown,
  Clock3,
  Crown,
  ExternalLink,
  Info,
  Layers,
  LayoutGrid,
  Mail,
  MapPin,
  Monitor,
  PencilLine,
  Phone,
  Settings,
  Smartphone,
  Store,
  Users,
  Zap,
} from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu.tsx";
import { Skeleton } from "@/components/ui/skeleton.tsx";
import { cn } from "@/lib/utils.ts";
import { supabase } from "@/lib/supabase.ts";
import { dashboardDateLocale, dashboardPlanLabel, dashboardTypeLabel } from "@/lib/dashboard-i18n.ts";
import { effectiveMaxTerminals } from "@/lib/dashboard-overview-data.ts";
import {
  fetchDashboardBusinessProfile,
  type DashboardBusinessProfile,
} from "@/lib/supabase-pos/business-profile.ts";
import {
  fetchDashboardPosDevices,
  type DashboardPosDevice,
} from "@/lib/supabase-pos/device-presence.ts";
import {
  fetchAllRestaurantsOwnedBySession,
  type OwnedRestaurantRow,
} from "@/lib/supabase-pos/phone-pos-session.ts";
import {
  readGeneralPrefs,
  VENUE_COVER_PREF_KEY,
} from "@/lib/supabase-pos/general-prefs-store.ts";
import { setDashboardRestaurantId, useDashboardRestaurant } from "@/hooks/use-dashboard-restaurant.ts";
import { useDashboardLocale } from "@/pages/dashboard/_components/dashboard-locale-context.tsx";
import {
  PortalHills,
  portalCard as card,
  portalShell as shell,
} from "@/pages/dashboard/_components/portal-chrome.tsx";
import { VenueSettingsPanel } from "./venue-settings.tsx";
import { VenueUsersSection, VenueUsersAddButton } from "./venue-users.tsx";
import { VenueLicensePanel } from "./venue-license.tsx";

const ONLINE_WINDOW_MS = 2 * 60 * 1000;
const TABS = ["overview", "devices", "team", "license", "settings"] as const;
type VenueTab = (typeof TABS)[number];

type StaffRow = {
  id: string;
  name: string;
  role: string;
  is_active: boolean | null;
  created_at?: string | null;
  permissions?: Record<string, unknown> | null;
};

const ROLE_STYLES: Record<string, string> = {
  admin: "bg-rose-50 text-[#ef2436]",
  manager: "bg-violet-50 text-violet-600",
  cashier: "bg-sky-50 text-sky-600",
  waiter: "bg-amber-50 text-amber-600",
  kitchen: "bg-emerald-50 text-emerald-600",
};

function deviceState(device: DashboardPosDevice): "online" | "offline" | "inactive" {
  if (device.disconnected_at) return "inactive";
  return Date.now() - new Date(device.last_seen_at).getTime() <= ONLINE_WINDOW_MS ? "online" : "offline";
}

function initials(name: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  return ((parts[0]?.[0] ?? "") + (parts[1]?.[0] ?? "")).toUpperCase() || "?";
}

function shortStaffName(name: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length < 2) return name;
  return `${parts[0]} ${parts[1][0]}.`;
}

function timezoneWithOffset(timezone: string) {
  if (!timezone) return "";
  try {
    const offset = new Intl.DateTimeFormat("en-US", { timeZone: timezone, timeZoneName: "shortOffset" })
      .formatToParts(new Date())
      .find((p) => p.type === "timeZoneName")?.value;
    return offset ? `${timezone} (${offset})` : timezone;
  } catch {
    return timezone;
  }
}

function IconTile({ icon: Icon, className }: { icon: LucideIcon; className?: string }) {
  return (
    <span className={cn("flex size-12 shrink-0 items-center justify-center rounded-2xl bg-rose-50 text-[#ef2436]", className)}>
      <Icon className="size-5" strokeWidth={1.7} />
    </span>
  );
}

function CardTitle({ icon: Icon, title, action }: { icon: LucideIcon; title: string; action?: ReactNode }) {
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

function OutlineAction({ icon: Icon, label, onClick }: { icon: LucideIcon; label: string; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="inline-flex items-center gap-1.5 rounded-lg border border-rose-200 px-2.5 py-1 text-[12px] font-semibold text-[#ef2436] transition-colors hover:bg-rose-50"
    >
      <Icon className="size-3.5" />
      {label}
    </button>
  );
}

function StatTile({ icon, value, label, badge }: { icon: LucideIcon; value: string; label: string; badge?: string }) {
  return (
    <div className={cn(card, "flex items-center gap-3.5 p-4")}>
      <IconTile icon={icon} />
      <div className="min-w-0 flex-1">
        <p className="truncate text-[1.5rem] font-bold leading-tight tracking-tight text-slate-900">{value}</p>
        <p className="truncate text-[13px] text-slate-500">{label}</p>
      </div>
      {badge ? (
        <span className="shrink-0 rounded-full bg-emerald-50 px-2.5 py-1 text-[11px] font-semibold text-emerald-600">
          {badge}
        </span>
      ) : null}
    </div>
  );
}

function DetailRow({ icon: Icon, label, children }: { icon: LucideIcon; label: string; children: ReactNode }) {
  return (
    <div className="grid grid-cols-[1.25rem_7.5rem_minmax(0,1fr)] items-center gap-2 py-2.5 text-[13px]">
      <Icon className="size-4 text-slate-400" strokeWidth={1.8} />
      <span className="text-slate-500">{label}</span>
      <span className="min-w-0 truncate font-medium text-slate-800">{children}</span>
    </div>
  );
}

function DevicesDonut({
  online,
  offline,
  inactive,
  totalLabel,
}: {
  online: number;
  offline: number;
  inactive: number;
  totalLabel: string;
}) {
  const radius = 52;
  const circumference = 2 * Math.PI * radius;
  const segments = [
    { value: online, color: "#16a34a" },
    { value: offline, color: "#cbd5e1" },
    { value: inactive, color: "#ef2436" },
  ];
  const sum = online + offline + inactive;
  let offset = 0;
  return (
    <div className="relative size-36 shrink-0">
      <svg viewBox="0 0 140 140" className="size-full -rotate-90">
        <circle cx="70" cy="70" r={radius} fill="none" stroke="#f1f5f9" strokeWidth="16" />
        {sum > 0
          ? segments.map((seg, i) => {
              const length = (seg.value / sum) * circumference;
              const el = (
                <circle
                  key={i}
                  cx="70"
                  cy="70"
                  r={radius}
                  fill="none"
                  stroke={seg.color}
                  strokeWidth="16"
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
        <span className="text-[1.6rem] font-bold leading-none text-slate-900">{sum}</span>
        <span className="mt-1 text-[11px] text-slate-500">{totalLabel}</span>
      </div>
    </div>
  );
}

export function VenueDetailPage({ requestedId }: { requestedId: string }) {
  const navigate = useNavigate();
  const { restaurant, refresh } = useDashboardRestaurant();
  const { t, lang } = useDashboardLocale();
  const locale = dashboardDateLocale(lang);
  const [searchParams, setSearchParams] = useSearchParams();
  const tabParam = searchParams.get("tab");
  const tab: VenueTab = TABS.includes(tabParam as VenueTab) ? (tabParam as VenueTab) : "overview";

  const [venues, setVenues] = useState<OwnedRestaurantRow[]>([]);
  const [profile, setProfile] = useState<DashboardBusinessProfile | null>(null);
  const [devices, setDevices] = useState<DashboardPosDevice[] | null>(null);
  const [staff, setStaff] = useState<StaffRow[] | null>(null);
  const [teamAddTick, setTeamAddTick] = useState(0);
  const [teamPane, setTeamPane] = useState<"users" | "permissions">("users");
  const [coverUrl, setCoverUrl] = useState<string | null>(null);

  useEffect(() => {
    setDashboardRestaurantId(requestedId);
    void refresh();
  }, [requestedId, refresh]);

  useEffect(() => {
    void fetchAllRestaurantsOwnedBySession().then(setVenues);
  }, []);

  const reloadStaff = async () => {
    const { data } = await supabase
      .from("staff")
      .select("id, name, role, is_active, created_at, permissions")
      .eq("restaurant_id", requestedId)
      .order("name");
    setStaff((data ?? []) as StaffRow[]);
  };

  useEffect(() => {
    let cancelled = false;
    setProfile(null);
    setDevices(null);
    setStaff(null);
    setCoverUrl(null);
    void fetchDashboardBusinessProfile(requestedId)
      .then((p) => !cancelled && setProfile(p))
      .catch(() => undefined);
    void fetchDashboardPosDevices([requestedId])
      .then((rows) => !cancelled && setDevices(rows))
      .catch(() => !cancelled && setDevices([]));
    void supabase
      .from("staff")
      .select("id, name, role, is_active, created_at, permissions")
      .eq("restaurant_id", requestedId)
      .order("name")
      .then(({ data }) => !cancelled && setStaff((data ?? []) as StaffRow[]));
    void readGeneralPrefs(requestedId)
      .then((prefs) => {
        if (cancelled) return;
        const cover = prefs[VENUE_COVER_PREF_KEY];
        setCoverUrl(typeof cover === "string" && cover.trim() ? cover.trim() : null);
      })
      .catch(() => {
        if (!cancelled) setCoverUrl(null);
      });
    return () => {
      cancelled = true;
    };
  }, [requestedId]);

  const setTab = (next: VenueTab) => {
    setSearchParams(next === "overview" ? {} : { tab: next });
  };

  const venue = restaurant && restaurant.id === requestedId ? restaurant : null;
  const venueRow = venues.find((v) => v.id === requestedId);

  const deviceStats = useMemo(() => {
    const rows = devices ?? [];
    const counts = { online: 0, offline: 0, inactive: 0 };
    for (const d of rows) counts[deviceState(d)] += 1;
    return { ...counts, connected: counts.online + counts.offline };
  }, [devices]);
  const activeStaff = (staff ?? []).filter((s) => s.is_active !== false);

  if (restaurant === undefined || !venue) {
    return (
      <div className={cn(shell, "space-y-4")}>
        <Skeleton className="h-12 w-full rounded-2xl" />
        <Skeleton className="h-28 w-full rounded-3xl" />
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} className="h-24 rounded-[1.35rem]" />
          ))}
        </div>
      </div>
    );
  }

  const licenseActive = venue.licenseStatus === "active";
  const planLabel = dashboardPlanLabel(venue.plan, lang);
  const maxDevices = effectiveMaxTerminals(venue.plan, venue.maxTerminals);
  const expiry = venue.licenseExpiry ? new Date(venue.licenseExpiry) : null;
  const expiryLabel =
    expiry && Number.isFinite(expiry.getTime())
      ? expiry.toLocaleDateString(locale, { month: "short", day: "numeric", year: "numeric" })
      : t("portal.vd_no_expiry");
  const city = [profile?.city, profile?.country].filter((v) => v?.trim()).join(", ");
  const address = [profile?.address || venue.address || venueRow?.address, city].filter((v) => v?.trim()).join(", ");
  const roleLabel = (role: string) => {
    const key = `portal.vd_role_${role}`;
    const label = t(key);
    return label === key ? role : label;
  };

  const tabs: Array<{ id: VenueTab; label: string; icon: LucideIcon }> = [
    { id: "overview", label: t("portal.vd_tab_overview"), icon: LayoutGrid },
    { id: "devices", label: t("portal.vd_tab_devices"), icon: Monitor },
    { id: "team", label: t("portal.vd_tab_team"), icon: Users },
    { id: "license", label: t("portal.vd_tab_license"), icon: Layers },
    { id: "settings", label: t("portal.vd_tab_settings"), icon: Settings },
  ];

  const quickActions: Array<{ label: string; icon: LucideIcon; onClick: () => void }> = [
    { label: t("portal.vd_qa_devices"), icon: Monitor, onClick: () => setTab("devices") },
    { label: t("portal.vd_qa_team"), icon: Users, onClick: () => setTab("team") },
    { label: t("portal.vd_qa_upgrade"), icon: Layers, onClick: () => navigate("/dashboard/billing") },
    { label: t("portal.vd_qa_settings"), icon: Settings, onClick: () => setTab("settings") },
    { label: t("portal.vd_qa_activity"), icon: Activity, onClick: () => navigate("/dashboard/overview") },
  ];

  const licenseCard = (
    <section className={cn(card, "p-5")}>
      <CardTitle
        icon={Layers}
        title={t("portal.vd_license")}
        action={<OutlineAction icon={PencilLine} label={t("portal.vd_manage")} onClick={() => navigate("/dashboard/billing")} />}
      />
      <div className="relative mt-4 overflow-hidden rounded-2xl bg-gradient-to-r from-rose-50 via-rose-50 to-rose-100/70 p-4">
        <Crown className="absolute right-5 top-1/2 size-16 -translate-y-1/2 text-[#ef2436]/15" strokeWidth={1.2} />
        <div className="relative grid gap-4 sm:grid-cols-2">
          <div>
            <p className="text-[17px] font-bold text-slate-900">{t("portal.vd_plan_name", { plan: planLabel })}</p>
            <p className="mt-0.5 text-[12px] text-slate-500">{t("portal.vd_up_to", { count: maxDevices })}</p>
            <span
              className={cn(
                "mt-2.5 inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-semibold",
                licenseActive ? "bg-emerald-100/70 text-emerald-700" : "bg-slate-100 text-slate-500",
              )}
            >
              {licenseActive ? t("portal.active") : t("portal.subscription_inactive")}
            </span>
          </div>
          <div className="sm:border-l sm:border-rose-200/70 sm:pl-5">
            <p className="text-[12px] text-slate-500">{t("portal.vd_renewal")}</p>
            <p className="mt-0.5 text-[17px] font-bold text-slate-900">{expiryLabel}</p>
          </div>
        </div>
      </div>
    </section>
  );

  return (
    <div className="min-h-full w-full bg-[#f4f6fb] text-slate-900">
      <div className={shell}>
        <section className="relative mb-4 py-3">
          <PortalHills />
          <div className="relative flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex min-w-0 items-center gap-4">
              <span className="flex h-20 w-28 shrink-0 items-center justify-center overflow-hidden rounded-2xl bg-gradient-to-br from-rose-100 via-rose-50 to-slate-100 shadow-sm ring-1 ring-white">
                {coverUrl ? (
                  <img src={coverUrl} alt="" className="h-full w-full object-cover" />
                ) : (
                  <Store className="size-9 text-[#ef2436]/70" strokeWidth={1.4} />
                )}
              </span>
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2.5">
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <button
                        type="button"
                        className="inline-flex max-w-full items-center gap-2 rounded-xl text-left outline-none"
                        aria-label={t("portal.vd_switch")}
                      >
                        <h1 className="truncate text-[1.65rem] font-bold tracking-tight text-slate-900 sm:text-[1.85rem]">
                          {venue.name}
                        </h1>
                        <ChevronDown className="size-5 shrink-0 text-slate-400" />
                      </button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="start" className="w-72 rounded-xl">
                      {(venues.length ? venues : [{ id: venue.id, name: venue.name }]).map((item) => {
                        const selected = item.id === venue.id;
                        return (
                          <DropdownMenuItem
                            key={item.id}
                            onClick={() => {
                              if (selected) return;
                              const query = tab === "overview" ? "" : `?tab=${tab}`;
                              navigate(`/dashboard/business-settings/${item.id}${query}`);
                            }}
                            className={cn("gap-2", selected && "bg-[#ef2436]/5 font-semibold text-[#ef2436]")}
                          >
                            <Store className="size-4 shrink-0 text-[#ef2436]" />
                            <span className="min-w-0 flex-1 truncate">{item.name}</span>
                            {selected ? <Check className="size-4 shrink-0" /> : null}
                          </DropdownMenuItem>
                        );
                      })}
                    </DropdownMenuContent>
                  </DropdownMenu>
                  <span
                    className={cn(
                      "inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[12px] font-semibold",
                      licenseActive ? "bg-emerald-50 text-emerald-600" : "bg-slate-100 text-slate-500",
                    )}
                  >
                    <span className={cn("size-1.5 rounded-full", licenseActive ? "bg-emerald-500" : "bg-slate-400")} />
                    {licenseActive ? t("portal.active") : t("portal.subscription_inactive")}
                  </span>
                </div>
                <p className="mt-1.5 flex flex-wrap items-center gap-x-5 gap-y-1 text-[13px] text-slate-600">
                  <span className="inline-flex items-center gap-1.5">
                    <MapPin className="size-4 text-[#ef2436]" />
                    {address || t("portal.no_address")}
                  </span>
                  <span className="text-slate-500">
                    {t("portal.vd_id")}: <span className="font-medium text-slate-700">{venue.licenseKey}</span>
                  </span>
                </p>
              </div>
            </div>
            <div className="flex shrink-0 gap-2.5 sm:mr-32">
              <Link
                to="/dashboard/overview"
                className="inline-flex h-10 items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 text-[13px] font-semibold text-[#ef2436] shadow-sm transition-colors hover:bg-rose-50"
              >
                <ExternalLink className="size-4" />
                {t("portal.vd_open")}
              </Link>
              <button
                type="button"
                onClick={() => navigate(`/dashboard/business-settings/${venue.id}/edit`)}
                className="inline-flex h-10 items-center gap-2 rounded-xl bg-[#ef2436] px-4 text-[13px] font-semibold text-white shadow-sm shadow-rose-200 transition-colors hover:bg-[#d31028]"
              >
                <PencilLine className="size-4" />
                {t("portal.vd_edit")}
              </button>
            </div>
          </div>
        </section>

        <nav className="no-scrollbar relative mb-5 flex gap-1 overflow-x-auto overflow-y-hidden border-b border-slate-200/80">
          {tabs.map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              type="button"
              onClick={() => setTab(id)}
              className={cn(
                "-mb-px inline-flex shrink-0 items-center gap-2 border-b-2 px-4 py-3 text-[13.5px] font-semibold transition-colors",
                tab === id
                  ? "border-[#ef2436] text-[#ef2436]"
                  : "border-transparent text-slate-600 hover:text-slate-900",
              )}
            >
              <Icon className="size-4" strokeWidth={1.8} />
              {label}
            </button>
          ))}
        </nav>

        {tab === "overview" ? (
          <>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
              <StatTile
                icon={Monitor}
                value={devices ? String(deviceStats.connected) : "—"}
                label={t("portal.vd_devices")}
                badge={devices ? t("portal.vd_online_count", { count: deviceStats.online }) : undefined}
              />
              <StatTile
                icon={Users}
                value={staff ? String(staff.length) : "—"}
                label={t("portal.vd_users")}
                badge={staff ? t("portal.vd_active_count", { count: activeStaff.length }) : undefined}
              />
              <StatTile icon={Layers} value={planLabel} label={t("portal.vd_plan")} />
              <StatTile icon={CalendarDays} value={expiryLabel} label={t("portal.vd_renewal")} />
            </div>

            <div className="mt-4 grid grid-cols-1 gap-4 xl:grid-cols-2">
              <section className={cn(card, "p-5")}>
                <CardTitle
                  icon={Info}
                  title={t("portal.vd_details")}
                  action={<OutlineAction icon={PencilLine} label={t("portal.vd_edit_short")} onClick={() => navigate(`/dashboard/business-settings/${venue.id}/edit`)} />}
                />
                <div className="mt-2 divide-y divide-slate-100">
                  <DetailRow icon={Building2} label={t("portal.vd_name")}>{venue.name}</DetailRow>
                  <DetailRow icon={MapPin} label={t("portal.vd_address")}>{address || "—"}</DetailRow>
                  <DetailRow icon={Phone} label={t("portal.vd_phone")}>{profile?.phone || venue.phone || "—"}</DetailRow>
                  <DetailRow icon={Mail} label={t("portal.vd_email")}>{profile?.email || "—"}</DetailRow>
                  <DetailRow icon={Clock3} label={t("portal.vd_timezone")}>
                    {timezoneWithOffset(profile?.timezone ?? "") || "—"}
                  </DetailRow>
                  <DetailRow icon={Store} label={t("portal.vd_type")}>
                    <span className="inline-flex rounded-lg bg-rose-50 px-2.5 py-0.5 text-[12px] font-semibold text-[#ef2436]">
                      {dashboardTypeLabel(venue.type, lang)}
                    </span>
                  </DetailRow>
                </div>
              </section>

              <div className="flex flex-col gap-4">
                {licenseCard}
                <section className={cn(card, "p-5")}>
                  <CardTitle icon={Zap} title={t("portal.vd_quick")} />
                  <div className="mt-4 grid grid-cols-2 gap-2.5 sm:grid-cols-5">
                    {quickActions.map((action) => (
                      <button
                        key={action.label}
                        type="button"
                        onClick={action.onClick}
                        className="flex flex-col items-center justify-center gap-2 rounded-2xl border border-slate-200/80 bg-white px-2 py-3.5 text-center transition-colors hover:border-rose-200 hover:bg-rose-50/50"
                      >
                        <action.icon className="size-5 text-[#ef2436]" strokeWidth={1.7} />
                        <span className="text-[11.5px] font-medium leading-tight text-slate-700">{action.label}</span>
                      </button>
                    ))}
                  </div>
                </section>
              </div>
            </div>

            <div className="mt-4 grid grid-cols-1 gap-4 xl:grid-cols-[minmax(0,1fr)_minmax(0,1.35fr)]">
              <section className={cn(card, "p-5")}>
                <CardTitle
                  icon={Monitor}
                  title={t("portal.vd_devices_title", { count: devices?.length ?? 0 })}
                  action={
                    <button
                      type="button"
                      onClick={() => setTab("devices")}
                      className="inline-flex items-center text-[12px] font-semibold text-[#ef2436]"
                    >
                      {t("portal.vd_view_all")}
                      <ArrowRight className="ml-1 size-3.5" />
                    </button>
                  }
                />
                {devices ? (
                  <div className="mt-4 flex flex-col items-center gap-6 sm:flex-row">
                    <DevicesDonut
                      online={deviceStats.online}
                      offline={deviceStats.offline}
                      inactive={deviceStats.inactive}
                      totalLabel={t("portal.vd_devices")}
                    />
                    <ul className="w-full space-y-3.5 text-[13px]">
                      {[
                        { label: t("portal.vd_online"), value: deviceStats.online, color: "bg-green-600" },
                        { label: t("portal.vd_offline"), value: deviceStats.offline, color: "bg-slate-300" },
                        { label: t("portal.vd_inactive"), value: deviceStats.inactive, color: "bg-[#ef2436]" },
                      ].map((row) => (
                        <li key={row.label} className="flex items-center justify-between">
                          <span className="inline-flex items-center gap-2.5 text-slate-600">
                            <span className={cn("size-2.5 rounded-full", row.color)} />
                            {row.label}
                          </span>
                          <span className="font-semibold text-slate-900">{row.value}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                ) : (
                  <Skeleton className="mt-4 h-36 rounded-2xl" />
                )}
              </section>

              <section className={cn(card, "p-5")}>
                <CardTitle
                  icon={Users}
                  title={t("portal.vd_team_title", { count: staff?.length ?? 0 })}
                  action={
                    <button
                      type="button"
                      onClick={() => setTab("team")}
                      className="inline-flex items-center text-[12px] font-semibold text-[#ef2436]"
                    >
                      {t("portal.vd_view_all")}
                      <ArrowRight className="ml-1 size-3.5" />
                    </button>
                  }
                />
                {!staff ? (
                  <Skeleton className="mt-4 h-28 rounded-2xl" />
                ) : staff.length === 0 ? (
                  <p className="mt-4 text-[13px] text-slate-500">{t("portal.vd_no_team")}</p>
                ) : (
                  <div className="mt-4 grid grid-cols-3 gap-3 sm:grid-cols-5">
                    {staff.slice(0, 4).map((member) => (
                      <div key={member.id} className="flex flex-col items-center gap-1.5 text-center">
                        <span className="flex size-12 items-center justify-center rounded-full bg-slate-100 text-[13px] font-bold text-slate-600 ring-2 ring-white">
                          {initials(member.name)}
                        </span>
                        <span className="w-full truncate text-[12.5px] font-semibold text-slate-800">
                          {shortStaffName(member.name)}
                        </span>
                        <span
                          className={cn(
                            "rounded-md px-2 py-0.5 text-[11px] font-semibold",
                            ROLE_STYLES[member.role] ?? "bg-slate-100 text-slate-600",
                          )}
                        >
                          {roleLabel(member.role)}
                        </span>
                      </div>
                    ))}
                    {staff.length > 4 ? (
                      <button
                        type="button"
                        onClick={() => setTab("team")}
                        className="flex flex-col items-center justify-center rounded-2xl bg-slate-50 text-slate-700 ring-1 ring-slate-200/70 transition-colors hover:bg-slate-100"
                      >
                        <span className="text-lg font-bold">+{staff.length - 4}</span>
                        <span className="text-[11px] text-slate-500">{t("portal.vd_more")}</span>
                      </button>
                    ) : null}
                  </div>
                )}
              </section>
            </div>
          </>
        ) : null}

        {tab === "devices" ? (
          <section className={cn(card, "p-5")}>
            <CardTitle
              icon={Monitor}
              title={t("portal.vd_devices_title", { count: devices?.length ?? 0 })}
              action={
                <Link to="/dashboard/devices" className="inline-flex items-center text-[12px] font-semibold text-[#ef2436]">
                  {t("portal.vd_open_devices")}
                  <ArrowRight className="ml-1 size-3.5" />
                </Link>
              }
            />
            {!devices ? (
              <Skeleton className="mt-4 h-40 rounded-2xl" />
            ) : devices.length === 0 ? (
              <p className="mt-4 text-[13px] text-slate-500">{t("portal.vd_no_devices")}</p>
            ) : (
              <ul className="mt-3 divide-y divide-slate-100">
                {devices.map((device) => {
                  const state = deviceState(device);
                  const phone = device.device_kind === "waiter_phone";
                  return (
                    <li key={device.id} className="flex items-center gap-3 py-3">
                      <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-rose-50 text-[#ef2436]">
                        {phone ? <Smartphone className="size-4" /> : <Monitor className="size-4" />}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-[13px] font-semibold text-slate-900">{device.display_name}</span>
                        <span className="block truncate text-[11.5px] text-slate-400">
                          {[phone ? t("portal.dv_type_phone") : t("portal.dv_type_pos"), device.os, device.app_version && `v${device.app_version}`]
                            .filter(Boolean)
                            .join(" · ")}
                        </span>
                      </span>
                      <span className="hidden text-[12px] text-slate-400 sm:block">
                        {new Date(device.last_seen_at).toLocaleString(locale, { dateStyle: "medium", timeStyle: "short" })}
                      </span>
                      <span
                        className={cn(
                          "rounded-full px-2.5 py-0.5 text-[11px] font-semibold",
                          state === "online"
                            ? "bg-emerald-50 text-emerald-600"
                            : state === "offline"
                              ? "bg-slate-100 text-slate-500"
                              : "bg-rose-50 text-[#ef2436]",
                        )}
                      >
                        {t(`portal.vd_${state}`)}
                      </span>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
        ) : null}

        {tab === "team" ? (
          <section className={cn(card, "p-5")}>
            <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
              <div className="min-w-0">
                <h2 className="flex items-center gap-2 text-[15px] font-semibold text-slate-900">
                  <Users className="size-[18px] text-[#ef2436]" strokeWidth={1.8} />
                  {t("portal.vd_team_title", { count: staff?.length ?? 0 })}
                </h2>
                <p className="mt-1 text-[13px] text-slate-500">{t("portal.vs_users_subtitle", { venue: venue.name })}</p>
              </div>
              {teamPane === "users" ? (
                <VenueUsersAddButton onClick={() => setTeamAddTick((n) => n + 1)} />
              ) : null}
            </div>
            <VenueUsersSection
              venueId={venue.id}
              licenseKey={venue.licenseKey}
              staff={staff}
              roleLabel={roleLabel}
              addTick={teamAddTick}
              pane={teamPane}
              onPaneChange={setTeamPane}
              onChanged={reloadStaff}
            />
          </section>
        ) : null}

        {tab === "license" ? (
          <VenueLicensePanel
            venue={venue}
            licenseActive={licenseActive}
            locationCount={venues.length}
            deviceCount={deviceStats.connected}
            staffCount={activeStaff.length}
            maxDevices={maxDevices}
            expiryLabel={expiryLabel}
          />
        ) : null}

        {tab === "settings" ? (
          <VenueSettingsPanel
            venue={venue}
            staff={staff}
            devices={devices}
            roleLabel={roleLabel}
            onSaved={refresh}
            onStaffChanged={reloadStaff}
          />
        ) : null}
      </div>

    </div>
  );
}

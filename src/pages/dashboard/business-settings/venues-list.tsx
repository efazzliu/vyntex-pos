import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import type { LucideIcon } from "lucide-react";
import {
  BarChart3,
  Box,
  Check,
  ChevronRight,
  LayoutGrid,
  Layers,
  List,
  MapPin,
  Monitor,
  MoreHorizontal,
  Plus,
  Settings,
  Store,
  Users,
} from "lucide-react";
import { Button } from "@/components/ui/button.tsx";
import { Skeleton } from "@/components/ui/skeleton.tsx";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu.tsx";
import { cn } from "@/lib/utils.ts";
import { supabase } from "@/lib/supabase.ts";
import {
  fetchDashboardAccountOverview,
  type DashboardAccountOverview,
} from "@/lib/dashboard-overview-data.ts";
import {
  fetchAllRestaurantsOwnedBySession,
  type OwnedRestaurantRow,
} from "@/lib/supabase-pos/phone-pos-session.ts";
import { VENUE_COVER_PREF_KEY } from "@/lib/supabase-pos/general-prefs-store.ts";
import { checkVyntexServices } from "@/lib/system-status.ts";
import { setDashboardRestaurantId } from "@/hooks/use-dashboard-restaurant.ts";
import { useDashboardLocale } from "@/pages/dashboard/_components/dashboard-locale-context.tsx";
import {
  PortalHills,
  PortalTopBar,
  portalCard as card,
  portalShell as shell,
} from "@/pages/dashboard/_components/portal-chrome.tsx";

type Filter = "all" | "active" | "inactive";
type Sort = "recent" | "name";
type View = "grid" | "list";

type VenueItem = {
  row: OwnedRestaurantRow;
  active: boolean;
  devices: number;
  staff: number | null;
  products: number | null;
  coverUrl: string | null;
};

async function fetchVenueCoverMap(ids: string[]): Promise<Record<string, string>> {
  if (ids.length === 0) return {};
  const { data, error } = await supabase
    .from("restaurants")
    .select("id, pos_general_prefs")
    .in("id", ids);
  if (error || !data) return {};
  const map: Record<string, string> = {};
  for (const row of data as Array<{ id: string; pos_general_prefs?: unknown }>) {
    const prefs = row.pos_general_prefs;
    if (!prefs || typeof prefs !== "object" || Array.isArray(prefs)) continue;
    const cover = (prefs as Record<string, unknown>)[VENUE_COVER_PREF_KEY];
    if (typeof cover === "string" && cover.trim()) map[row.id] = cover.trim();
  }
  return map;
}

function isLicenseActive(row: OwnedRestaurantRow): boolean {
  const expiry = row.license_expiry ? new Date(row.license_expiry).getTime() : 0;
  return row.license_status === "active" && expiry > Date.now();
}

function IconTile({ icon: Icon, className }: { icon: LucideIcon; className?: string }) {
  return (
    <span className={cn("flex size-12 shrink-0 items-center justify-center rounded-2xl bg-rose-50 text-[#ef2436]", className)}>
      <Icon className="size-[22px]" strokeWidth={1.6} />
    </span>
  );
}

function SummaryTile({
  label,
  value,
  icon,
  tone = "red",
}: {
  label: string;
  value: number | null;
  icon: LucideIcon;
  tone?: "red" | "green";
}) {
  return (
    <div className={cn(card, "flex items-center gap-3.5 p-4")}>
      <IconTile icon={icon} className={tone === "green" ? "bg-emerald-50 text-emerald-600" : undefined} />
      <div className="min-w-0">
        <p className="truncate text-[13px] font-semibold text-slate-700">{label}</p>
        <p className="mt-0.5 text-[1.7rem] font-bold leading-none tracking-tight text-slate-900">
          {value === null ? "—" : value}
        </p>
      </div>
    </div>
  );
}

function ViewToggle({
  view,
  onChange,
  gridLabel,
  listLabel,
}: {
  view: View;
  onChange: (view: View) => void;
  gridLabel: string;
  listLabel: string;
}) {
  const btn = (value: View, Icon: LucideIcon, label: string) => (
    <button
      type="button"
      aria-label={label}
      aria-pressed={view === value}
      onClick={() => onChange(value)}
      className={cn(
        "flex h-10 w-12 items-center justify-center rounded-xl transition-colors",
        view === value
          ? "bg-[#ef2436] text-white shadow-[0_8px_18px_-10px_rgba(239,36,54,0.9)]"
          : "text-slate-500 hover:text-slate-800",
      )}
    >
      <Icon className="size-[18px]" strokeWidth={1.8} />
    </button>
  );
  return (
    <div className="flex items-center gap-1 rounded-2xl border border-slate-200/80 bg-white p-1 shadow-sm">
      {btn("grid", LayoutGrid, gridLabel)}
      {btn("list", List, listLabel)}
    </div>
  );
}

function VenuePhoto({ coverUrl }: { coverUrl?: string | null }) {
  if (coverUrl) {
    return (
      <div className="relative h-36 overflow-hidden bg-slate-100">
        <img src={coverUrl} alt="" className="h-full w-full object-cover" />
        <div className="absolute inset-0 bg-gradient-to-t from-black/15 via-transparent to-transparent" />
      </div>
    );
  }
  return (
    <div className="relative h-36 overflow-hidden bg-gradient-to-br from-rose-100 via-rose-50 to-slate-100">
      <div className="absolute -right-10 -top-12 size-44 rounded-full bg-white/50" />
      <div className="absolute -bottom-16 left-6 size-40 rounded-full bg-rose-200/40" />
      <Store className="absolute left-1/2 top-1/2 size-12 -translate-x-1/2 -translate-y-1/2 text-[#ef2436]/35" strokeWidth={1.3} />
    </div>
  );
}

function VenueAvatar({ coverUrl }: { coverUrl?: string | null }) {
  if (coverUrl) {
    return (
      <span className="relative size-12 shrink-0 overflow-hidden rounded-2xl bg-slate-100 ring-1 ring-slate-200/70">
        <img src={coverUrl} alt="" className="h-full w-full object-cover" />
      </span>
    );
  }
  return <IconTile icon={Store} />;
}

function StatusBadge({ active, label }: { active: boolean; label: string }) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-semibold shadow-sm",
        active ? "bg-emerald-50 text-emerald-600" : "bg-white text-slate-500",
      )}
    >
      {active ? <Check className="size-3.5" strokeWidth={2.5} /> : <span className="size-1.5 rounded-full bg-slate-400" />}
      {label}
    </span>
  );
}

function VenueMetric({ icon: Icon, label, value }: { icon: LucideIcon; label: string; value: number | null }) {
  return (
    <div className="flex min-w-0 items-center gap-2">
      <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-rose-50 text-[#ef2436]">
        <Icon className="size-4" strokeWidth={1.8} />
      </span>
      <span className="min-w-0">
        <span className="block truncate text-[11px] text-slate-500">{label}</span>
        <span className="block text-base font-bold leading-tight text-slate-900">{value === null ? "—" : value}</span>
      </span>
    </div>
  );
}

export function VenuesListPage() {
  const { t } = useDashboardLocale();
  const navigate = useNavigate();
  const [rows, setRows] = useState<OwnedRestaurantRow[] | null>(null);
  const [account, setAccount] = useState<DashboardAccountOverview | null>(null);
  const [covers, setCovers] = useState<Record<string, string>>({});
  const [systemOk, setSystemOk] = useState<boolean | null>(null);
  const [filter, setFilter] = useState<Filter>("all");
  const [sort, setSort] = useState<Sort>("recent");
  const [view, setView] = useState<View>("grid");
  const [query, setQuery] = useState("");

  useEffect(() => {
    let cancelled = false;
    void fetchAllRestaurantsOwnedBySession()
      .then(async (list) => {
        if (cancelled) return;
        setRows(list);
        const [overview, coverMap] = await Promise.all([
          fetchDashboardAccountOverview(list),
          fetchVenueCoverMap(list.map((r) => r.id)),
        ]);
        if (!cancelled) {
          setAccount(overview);
          setCovers(coverMap);
        }
      })
      .catch(() => {
        if (!cancelled) setRows([]);
      });
    void checkVyntexServices()
      .then((s) => !cancelled && setSystemOk(s.every((x) => x.operational)))
      .catch(() => !cancelled && setSystemOk(null));
    return () => {
      cancelled = true;
    };
  }, []);

  const items = useMemo<VenueItem[]>(() => {
    if (!rows) return [];
    return rows.map((row) => {
      const stats = account?.venues.find((v) => v.id === row.id);
      return {
        row,
        active: isLicenseActive(row),
        devices: stats?.deviceCount ?? 0,
        staff: stats ? stats.staffCount : null,
        products: stats ? stats.productCount : null,
        coverUrl: covers[row.id] ?? null,
      };
    });
  }, [rows, account, covers]);

  const activeCount = items.filter((i) => i.active).length;
  const inactiveCount = items.length - activeCount;

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = items.filter((item) => {
      if (filter === "active" && !item.active) return false;
      if (filter === "inactive" && item.active) return false;
      if (!q) return true;
      return (
        item.row.name.toLowerCase().includes(q) ||
        (item.row.address ?? "").toLowerCase().includes(q)
      );
    });
    return list.sort((a, b) =>
      sort === "name"
        ? a.row.name.localeCompare(b.row.name)
        : new Date(b.row.created_at ?? 0).getTime() - new Date(a.row.created_at ?? 0).getTime(),
    );
  }, [items, filter, sort, query]);

  const openStats = (id: string) => {
    setDashboardRestaurantId(id);
    navigate("/dashboard/overview");
  };
  const openDashboard = (id: string) => {
    setDashboardRestaurantId(id);
    navigate("/dashboard/restaurant-pos");
  };
  const manageHref = (id: string) => `/dashboard/business-settings/${id}`;

  const filters: Array<{ id: Filter; label: string; dot?: string }> = [
    { id: "all", label: t("portal.vn_filter_all", { count: items.length }) },
    { id: "active", label: t("portal.vn_filter_active", { count: activeCount }), dot: "bg-emerald-500" },
    { id: "inactive", label: t("portal.vn_filter_inactive", { count: inactiveCount }), dot: "bg-slate-400" },
  ];

  const venueMenu = (id: string, className?: string) => (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          aria-label={t("portal.vn_manage")}
          className={cn(
            "flex size-8 items-center justify-center rounded-xl bg-white text-slate-600 shadow-sm ring-1 ring-slate-200/70 hover:text-slate-900",
            className,
          )}
        >
          <MoreHorizontal className="size-4" />
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-48 rounded-xl">
        <DropdownMenuItem asChild>
          <Link to={manageHref(id)}>
            <Settings className="size-4" />
            {t("portal.vn_manage")}
          </Link>
        </DropdownMenuItem>
        <DropdownMenuItem onClick={() => openStats(id)}>
          <BarChart3 className="size-4" />
          {t("portal.vn_stats")}
        </DropdownMenuItem>
        <DropdownMenuItem onClick={() => openDashboard(id)}>
          <Store className="size-4" />
          {t("portal.vn_open_dashboard")}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );

  return (
    <div className="min-h-full w-full bg-[#f4f6fb] text-slate-900">
      <div className={shell}>
        <PortalTopBar
          venues={(rows ?? []).map((r) => ({ id: r.id, name: r.name }))}
          venueLabel={t("portal.all_venues")}
          onSelectVenue={openStats}
          statusOk={systemOk}
          statusOkLabel={t("portal.system_active")}
          statusBadLabel={t("portal.system_attention")}
          searchValue={query}
          onSearchChange={setQuery}
          searchPlaceholder={t("portal.vn_search")}
        />

        <section className="relative mb-5 min-h-[6.5rem] py-4">
          <PortalHills />
          <div className="relative flex items-center gap-3.5">
            <IconTile icon={Layers} className="bg-white shadow-sm ring-1 ring-slate-200/70" />
            <div>
              <h1 className="text-[1.65rem] font-bold tracking-tight text-slate-900 sm:text-[1.85rem]">
                {t("portal.vn_title")}
              </h1>
              <p className="mt-0.5 text-sm text-slate-500">{t("portal.vn_subtitle")}</p>
            </div>
          </div>
        </section>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
          <SummaryTile label={t("portal.vn_total")} value={rows ? items.length : null} icon={Store} />
          <SummaryTile label={t("portal.vn_active")} value={rows ? activeCount : null} icon={Store} tone="green" />
          <SummaryTile label={t("portal.vn_devices")} value={account ? account.deviceCount : null} icon={Monitor} />
          <SummaryTile label={t("portal.vn_staff")} value={account ? account.staffCount : null} icon={Users} />
          <SummaryTile label={t("portal.vn_products")} value={account ? account.productCount : null} icon={Layers} />
        </div>

        <div className="mt-5 flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
          <div className="flex flex-wrap items-center gap-2">
            {filters.map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setFilter(f.id)}
                className={cn(
                  "inline-flex h-10 items-center gap-2 rounded-2xl px-4 text-[13px] font-semibold transition-colors",
                  filter === f.id
                    ? "bg-[#ef2436] text-white shadow-[0_10px_22px_-12px_rgba(239,36,54,0.9)]"
                    : "border border-slate-200/80 bg-white text-slate-700 shadow-sm hover:border-slate-300",
                )}
              >
                <span className={cn("size-2 rounded-full", filter === f.id ? "bg-white/90" : f.dot ?? "bg-[#ef2436]")} />
                {f.label}
              </button>
            ))}
          </div>
          <div className="flex items-center gap-2">
            <ViewToggle view={view} onChange={setView} gridLabel={t("portal.vn_grid")} listLabel={t("portal.vn_list")} />
            <Button asChild className="h-11 rounded-2xl bg-[#ef2436] px-6 text-sm font-semibold text-white shadow-[0_12px_24px_-12px_rgba(239,36,54,0.9)] hover:bg-[#d31028]">
              <Link to="/dashboard/get-started">
                <Plus className="size-4" />
                {t("portal.vn_add")}
              </Link>
            </Button>
          </div>
        </div>

        <section className={cn(card, "mt-4 p-5")}>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-lg font-bold text-slate-900">{t("portal.vn_list_title")}</h2>
            <div className="flex items-center gap-2">
              <ViewToggle view={view} onChange={setView} gridLabel={t("portal.vn_grid")} listLabel={t("portal.vn_list")} />
              <label className="relative flex h-12 items-center gap-2 rounded-2xl border border-slate-200/80 bg-white pl-4 pr-3 text-[13px] shadow-sm">
                <span className="text-slate-500">{t("portal.vn_sort")}</span>
                <select
                  value={sort}
                  onChange={(e) => setSort(e.target.value as Sort)}
                  className="cursor-pointer appearance-none bg-transparent pr-6 font-semibold text-slate-800 outline-none"
                >
                  <option value="recent">{t("portal.vn_sort_recent")}</option>
                  <option value="name">{t("portal.vn_sort_name")}</option>
                </select>
                <ChevronRight className="pointer-events-none absolute right-3 size-4 rotate-90 text-slate-500" />
              </label>
            </div>
          </div>

          {rows === null ? (
            <div className="mt-5 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
              {Array.from({ length: 3 }).map((_, i) => (
                <Skeleton key={i} className="h-80 rounded-[1.35rem]" />
              ))}
            </div>
          ) : items.length === 0 ? (
            <div className="flex flex-col items-center gap-4 px-6 py-14 text-center">
              <IconTile icon={Store} className="size-14" />
              <div>
                <p className="font-semibold text-slate-900">{t("business.empty_title")}</p>
                <p className="mt-1 max-w-sm text-sm text-slate-500">{t("business.empty_body")}</p>
              </div>
              <Button asChild className="h-10 rounded-xl bg-[#ef2436] px-5 text-white hover:bg-[#d31028]">
                <Link to="/dashboard/get-started">{t("business.activate")}</Link>
              </Button>
            </div>
          ) : visible.length === 0 ? (
            <p className="py-12 text-center text-sm text-slate-500">{t("portal.vn_no_match")}</p>
          ) : view === "grid" ? (
            <ul className="mt-5 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
              {visible.map((item) => {
                const address = (item.row.address ?? "").trim();
                return (
                  <li key={item.row.id} className={cn(card, "overflow-hidden")}>
                    <div className="relative">
                      <VenuePhoto coverUrl={item.coverUrl} />
                      <div className="absolute left-3 top-3">
                        <StatusBadge
                          active={item.active}
                          label={item.active ? t("portal.vn_active_badge") : t("portal.vn_inactive_badge")}
                        />
                      </div>
                      {venueMenu(item.row.id, "absolute right-3 top-3")}
                    </div>
                    <div className="p-4">
                      <Link to={manageHref(item.row.id)} className="group flex items-center gap-3">
                        <VenueAvatar coverUrl={item.coverUrl} />
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-[17px] font-bold text-slate-900">{item.row.name}</span>
                          <span className="mt-0.5 flex items-center gap-1 truncate text-[12px] text-slate-500">
                            <MapPin className="size-3.5 shrink-0 text-[#ef2436]" />
                            {address || t("portal.no_address")}
                          </span>
                        </span>
                        <ChevronRight className="size-5 shrink-0 text-[#ef2436] transition-transform group-hover:translate-x-0.5" />
                      </Link>
                      <div className="mt-4 grid grid-cols-3 gap-2 border-y border-slate-100 py-3.5">
                        <VenueMetric icon={Monitor} label={t("portal.vn_devices_short")} value={item.devices} />
                        <VenueMetric icon={Users} label={t("portal.vn_staff_short")} value={item.staff} />
                        <VenueMetric icon={Box} label={t("portal.vn_products_short")} value={item.products} />
                      </div>
                      <div className="mt-4 grid grid-cols-2 gap-3">
                        <Button
                          asChild
                          variant="outline"
                          className="h-11 rounded-2xl border-slate-200 text-[13px] font-semibold text-slate-700 shadow-none hover:bg-slate-50"
                        >
                          <Link to={manageHref(item.row.id)}>
                            <Settings className="size-4" />
                            {t("portal.vn_manage")}
                          </Link>
                        </Button>
                        <Button
                          type="button"
                          variant="outline"
                          onClick={() => openStats(item.row.id)}
                          className="h-11 rounded-2xl border-[#ef2436]/40 bg-rose-50/40 text-[13px] font-semibold text-[#ef2436] shadow-none hover:bg-rose-50 hover:text-[#d31028]"
                        >
                          <BarChart3 className="size-4" />
                          {t("portal.vn_stats")}
                        </Button>
                      </div>
                    </div>
                  </li>
                );
              })}
            </ul>
          ) : (
            <ul className="mt-5 divide-y divide-slate-100 overflow-hidden rounded-[1.1rem] border border-slate-200/70">
              {visible.map((item) => {
                const address = (item.row.address ?? "").trim();
                return (
                  <li key={item.row.id} className="flex flex-col gap-3 bg-white p-4 lg:flex-row lg:items-center">
                    <Link to={manageHref(item.row.id)} className="flex min-w-0 flex-1 items-center gap-3">
                      <VenueAvatar coverUrl={item.coverUrl} />
                      <span className="min-w-0">
                        <span className="flex items-center gap-2">
                          <span className="truncate font-bold text-slate-900">{item.row.name}</span>
                          <StatusBadge
                            active={item.active}
                            label={item.active ? t("portal.vn_active_badge") : t("portal.vn_inactive_badge")}
                          />
                        </span>
                        <span className="mt-0.5 flex items-center gap-1 truncate text-[12px] text-slate-500">
                          <MapPin className="size-3.5 shrink-0 text-[#ef2436]" />
                          {address || t("portal.no_address")}
                        </span>
                      </span>
                    </Link>
                    <div className="grid grid-cols-3 gap-4 lg:w-80">
                      <VenueMetric icon={Monitor} label={t("portal.vn_devices_short")} value={item.devices} />
                      <VenueMetric icon={Users} label={t("portal.vn_staff_short")} value={item.staff} />
                      <VenueMetric icon={Box} label={t("portal.vn_products_short")} value={item.products} />
                    </div>
                    <div className="flex items-center gap-2">
                      <Button asChild variant="outline" className="h-10 rounded-xl border-slate-200 text-[13px] font-semibold text-slate-700 shadow-none">
                        <Link to={manageHref(item.row.id)}>
                          <Settings className="size-4" />
                          {t("portal.vn_manage")}
                        </Link>
                      </Button>
                      <Button
                        type="button"
                        variant="outline"
                        onClick={() => openStats(item.row.id)}
                        className="h-10 rounded-xl border-[#ef2436]/40 bg-rose-50/40 text-[13px] font-semibold text-[#ef2436] shadow-none hover:bg-rose-50"
                      >
                        <BarChart3 className="size-4" />
                        {t("portal.vn_stats")}
                      </Button>
                      {venueMenu(item.row.id)}
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}

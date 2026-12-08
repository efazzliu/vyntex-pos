import { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import type { LucideIcon } from "lucide-react";
import {
  ArrowLeft,
  CalendarDays,
  ChevronDown,
  Clock3,
  Eye,
  LayoutGrid,
  List,
  MapPin,
  Monitor,
  MoreHorizontal,
  Pencil,
  Plus,
  RefreshCw,
  Router,
  ShieldCheck,
  Smartphone,
  Tablet,
  Unplug,
  WifiOff,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button.tsx";
import { Checkbox } from "@/components/ui/checkbox.tsx";
import { Input } from "@/components/ui/input.tsx";
import { Skeleton } from "@/components/ui/skeleton.tsx";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog.tsx";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog.tsx";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu.tsx";
import {
  disconnectDashboardPosDevice,
  fetchDashboardPosDevices,
  renameDashboardPosDevice,
  type DashboardPosDevice,
} from "@/lib/supabase-pos/device-presence.ts";
import {
  fetchAllRestaurantsOwnedBySession,
  type OwnedRestaurantRow,
} from "@/lib/supabase-pos/phone-pos-session.ts";
import {
  effectiveMaxTerminals,
  parseRegisteredDeviceIds,
} from "@/lib/dashboard-overview-data.ts";
import { dashboardDateLocale } from "@/lib/dashboard-i18n.ts";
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
} from "@/pages/dashboard/_components/portal-chrome.tsx";

type DeviceWithVenue = DashboardPosDevice & {
  venue: OwnedRestaurantRow;
};
type KindFilter = "all" | "pos" | "phone";
type View = "list" | "grid";

const ONLINE_WINDOW_MS = 2 * 60 * 1000;

function isOnline(device: DashboardPosDevice): boolean {
  return (
    !device.disconnected_at &&
    Date.now() - new Date(device.last_seen_at).getTime() <= ONLINE_WINDOW_MS
  );
}

function isPhone(device: DashboardPosDevice) {
  return device.device_kind === "waiter_phone";
}

function deviceIcon(device: DashboardPosDevice): LucideIcon {
  if (isPhone(device)) return Smartphone;
  if (/android|ios/i.test(device.os ?? "")) return Tablet;
  return Monitor;
}

function lastSeenLabel(iso: string | null, locale: string, todayLabel: string, neverLabel: string) {
  if (!iso) return neverLabel;
  const d = new Date(iso);
  if (!Number.isFinite(d.getTime()) || d.getTime() <= 0) return neverLabel;
  const time = d.toLocaleTimeString(locale, { hour: "2-digit", minute: "2-digit" });
  if (d.toDateString() === new Date().toDateString()) return `${todayLabel}, ${time}`;
  return d.toLocaleString(locale, { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
}

function exactTime(iso: string | null, locale: string): string {
  if (!iso) return "—";
  return new Date(iso).toLocaleString(locale);
}

export default function DashboardDevicesPage() {
  const { t, lang } = useDashboardLocale();
  const dateLocale = dashboardDateLocale(lang);
  const { restaurant } = useDashboardRestaurant();
  const [licenses, setLicenses] = useState<OwnedRestaurantRow[] | null>(null);
  const [devices, setDevices] = useState<DashboardPosDevice[]>([]);
  const [loading, setLoading] = useState(true);
  const [venueId, setVenueId] = useState<string | null>(null);
  const [kind, setKind] = useState<KindFilter>("all");
  const [view, setView] = useState<View>("list");
  const [query, setQuery] = useState("");
  const [checked, setChecked] = useState<Set<string>>(new Set());
  const [selected, setSelected] = useState<DeviceWithVenue | null>(null);
  const [renaming, setRenaming] = useState<DeviceWithVenue | null>(null);
  const [disconnecting, setDisconnecting] = useState<DeviceWithVenue[]>([]);
  const [name, setName] = useState("");
  const [locationName, setLocationName] = useState("");
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    try {
      const owned = await fetchAllRestaurantsOwnedBySession();
      setLicenses(owned);
      try {
        setDevices(await fetchDashboardPosDevices(owned.map((row) => row.id)));
      } catch (error) {
        // Until migration 030 is deployed, show registered IDs rather than an empty page.
        const fallback = owned.flatMap((venue) =>
          parseRegisteredDeviceIds(venue.registered_devices, venue.device_id).map(
            (deviceId, index): DashboardPosDevice => ({
              id: `${venue.id}:${deviceId}`,
              restaurant_id: venue.id,
              device_id: deviceId,
              display_name: `POS-${String(index + 1).padStart(2, "0")}`,
              location_name: null,
              os: null,
              app_version: null,
              ip_address: null,
              first_seen_at: venue.created_at ?? new Date(0).toISOString(),
              last_seen_at: new Date(0).toISOString(),
              last_sync_at: null,
              disconnected_at: null,
            }),
          ),
        );
        setDevices(fallback);
        console.warn("[devices] metadata unavailable", error);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
    const interval = window.setInterval(() => void load(), 30_000);
    return () => window.clearInterval(interval);
  }, [load]);

  useEffect(() => {
    if (venueId || !licenses?.length || restaurant === undefined) return;
    const preferred = licenses.find((row) => row.id === restaurant?.id) ?? licenses[0];
    setVenueId(preferred.id);
  }, [licenses, restaurant, venueId]);

  const venue = licenses?.find((row) => row.id === venueId) ?? null;

  const venueRows = useMemo<DeviceWithVenue[]>(() => {
    if (!venue) return [];
    return devices
      .filter((device) => !device.disconnected_at && device.restaurant_id === venue.id)
      .map((device) => ({ ...device, venue }));
  }, [devices, venue]);

  const posCount = venueRows.filter((d) => !isPhone(d)).length;
  const phoneCount = venueRows.length - posCount;
  const onlineCount = venueRows.filter(isOnline).length;
  const allowed = venue ? effectiveMaxTerminals(venue.plan ?? "professional", venue.max_terminals) : 0;

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    return venueRows.filter((device) => {
      if (kind === "pos" && isPhone(device)) return false;
      if (kind === "phone" && !isPhone(device)) return false;
      if (!q) return true;
      return [device.display_name, device.location_name, device.os, device.device_id]
        .filter(Boolean)
        .some((value) => String(value).toLowerCase().includes(q));
    });
  }, [venueRows, kind, query]);

  const visibleChecked = visible.filter((d) => checked.has(d.id));
  const allChecked = visible.length > 0 && visibleChecked.length === visible.length;

  const toggleChecked = (id: string, on: boolean) => {
    setChecked((prev) => {
      const next = new Set(prev);
      if (on) next.add(id);
      else next.delete(id);
      return next;
    });
  };

  const selectVenue = (id: string) => {
    setDashboardRestaurantId(id);
    setVenueId(id);
    setChecked(new Set());
  };

  const startRename = (device: DeviceWithVenue) => {
    setName(device.display_name);
    setLocationName(device.location_name ?? "");
    setRenaming(device);
  };

  const saveRename = async () => {
    if (!renaming || !name.trim()) return;
    setSaving(true);
    try {
      await renameDashboardPosDevice(renaming.id, name, locationName);
      toast.success(t("devices.toast_renamed"));
      setRenaming(null);
      await load();
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : t("devices.toast_rename_failed"),
      );
    } finally {
      setSaving(false);
    }
  };

  const disconnect = async () => {
    if (disconnecting.length === 0) return;
    setSaving(true);
    try {
      for (const device of disconnecting) {
        await disconnectDashboardPosDevice(device.restaurant_id, device.device_id);
      }
      toast.success(t("devices.toast_disconnected"));
      setChecked(new Set());
      setDisconnecting([]);
      setSelected(null);
      await load();
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : t("devices.toast_disconnect_failed"),
      );
    } finally {
      setSaving(false);
    }
  };

  const typePill = (device: DeviceWithVenue) => {
    const phone = isPhone(device);
    const Icon = phone ? Smartphone : Monitor;
    return (
      <span className="inline-flex items-center gap-1.5 rounded-lg bg-slate-50 px-2.5 py-1 text-[12px] font-medium text-slate-600 ring-1 ring-slate-100">
        <Icon className="size-3.5" strokeWidth={1.8} />
        {phone ? t("portal.dv_type_phone") : t("portal.dv_type_pos")}
      </span>
    );
  };

  const statusPill = (device: DeviceWithVenue) => {
    const online = isOnline(device);
    return (
      <span
        className={cn(
          "inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-[12px] font-semibold",
          online ? "bg-emerald-50 text-emerald-600" : "bg-slate-100 text-slate-500",
        )}
      >
        <span className={cn("size-1.5 rounded-full", online ? "bg-emerald-500" : "bg-slate-400")} />
        {online ? t("devices.status_online") : t("devices.status_offline")}
      </span>
    );
  };

  const locationPill = (device: DeviceWithVenue) =>
    device.location_name?.trim() ? (
      <span className="inline-flex max-w-[10rem] truncate rounded-lg bg-rose-50 px-2.5 py-1 text-[12px] font-semibold text-[#ef2436]">
        {device.location_name}
      </span>
    ) : (
      <span className="text-slate-300">—</span>
    );

  const actionsMenu = (device: DeviceWithVenue) => (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          aria-label={t("portal.dv_col_actions")}
          className="flex size-9 items-center justify-center rounded-xl bg-white text-slate-600 shadow-sm ring-1 ring-slate-200/70 hover:text-slate-900"
        >
          <MoreHorizontal className="size-4" />
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-48 rounded-xl">
        <DropdownMenuItem onClick={() => setSelected(device)}>
          <Eye className="size-4" />
          {t("devices.action_view")}
        </DropdownMenuItem>
        <DropdownMenuItem onClick={() => startRename(device)}>
          <Pencil className="size-4" />
          {t("devices.action_rename")}
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem
          onClick={() => setDisconnecting([device])}
          className="text-red-600 focus:bg-red-50 focus:text-red-700"
        >
          <Unplug className="size-4" />
          {t("devices.action_disconnect")}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );

  const breadcrumbs = (
    <nav className="flex min-w-0 items-center gap-2 text-sm">
      <Link
        to="/dashboard/business-settings"
        aria-label={t("portal.dv_back")}
        className="flex size-9 shrink-0 items-center justify-center rounded-xl text-slate-600 hover:bg-slate-100 hover:text-slate-900"
      >
        <ArrowLeft className="size-4" />
      </Link>
      <Link to="/dashboard/business-settings" className="font-medium text-slate-500 hover:text-slate-900">
        {t("portal.vn_title")}
      </Link>
      <span className="text-slate-300">/</span>
      {licenses && licenses.length > 1 ? (
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button type="button" className="inline-flex min-w-0 items-center gap-1 font-medium text-slate-500 hover:text-slate-900">
              <span className="max-w-[10rem] truncate">{venue?.name ?? "—"}</span>
              <ChevronDown className="size-3.5 shrink-0" />
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="start" className="w-56 rounded-xl">
            {licenses.map((row) => (
              <DropdownMenuItem key={row.id} onClick={() => selectVenue(row.id)}>
                <span className="truncate">{row.name}</span>
              </DropdownMenuItem>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>
      ) : (
        <span className="max-w-[10rem] truncate font-medium text-slate-500">{venue?.name ?? "—"}</span>
      )}
      <span className="text-slate-300">/</span>
      <span className="font-semibold text-slate-900">{t("portal.dv_title")}</span>
    </nav>
  );

  const filters: Array<{ id: KindFilter; label: string; icon: LucideIcon }> = [
    { id: "all", label: t("portal.dv_filter_all", { count: venueRows.length }), icon: Monitor },
    { id: "pos", label: t("portal.dv_filter_pos", { count: posCount }), icon: Monitor },
    { id: "phone", label: t("portal.dv_filter_phone", { count: phoneCount }), icon: Smartphone },
  ];

  const viewToggle = (
    <div className="flex items-center gap-1 rounded-2xl border border-slate-200/80 bg-white p-1 shadow-sm">
      {([
        ["grid", LayoutGrid, t("portal.vn_grid")],
        ["list", List, t("portal.vn_list")],
      ] as const).map(([value, Icon, label]) => (
        <button
          key={value}
          type="button"
          aria-label={label}
          aria-pressed={view === value}
          onClick={() => setView(value)}
          className={cn(
            "flex h-10 w-12 items-center justify-center rounded-xl transition-colors",
            view === value ? "bg-rose-50 text-[#ef2436] ring-1 ring-[#ef2436]/30" : "text-slate-500 hover:text-slate-800",
          )}
        >
          <Icon className="size-[18px]" strokeWidth={1.8} />
        </button>
      ))}
    </div>
  );

  if (loading) {
    return (
      <div className={cn(shell, "space-y-4")}>
        <Skeleton className="h-12 w-full rounded-2xl" />
        <Skeleton className="h-16 w-80 rounded-2xl" />
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} className="h-24 rounded-[1.35rem]" />
          ))}
        </div>
        <Skeleton className="h-80 rounded-[1.35rem]" />
      </div>
    );
  }

  return (
    <div className="min-h-full w-full bg-[#f4f6fb] text-slate-900">
      <div className={shell}>
        <PortalTopBar
          venues={(licenses ?? []).map((row) => ({ id: row.id, name: row.name }))}
          venueLabel={venue?.name ?? ""}
          selectedVenueId={venue?.id}
          onSelectVenue={selectVenue}
          statusOk={null}
          statusOkLabel=""
          statusBadLabel=""
          leading={breadcrumbs}
          searchValue={query}
          onSearchChange={setQuery}
          searchPlaceholder={t("portal.dv_search")}
        />

        <section className="relative mb-5 min-h-[6.5rem] py-4">
          <PortalHills />
          <div className="relative flex items-center gap-3.5">
            <span className="flex size-14 shrink-0 items-center justify-center rounded-2xl bg-rose-50 text-[#ef2436] shadow-sm ring-1 ring-rose-100">
              <Monitor className="size-6" strokeWidth={1.6} />
            </span>
            <div>
              <h1 className="text-[1.65rem] font-bold tracking-tight text-slate-900 sm:text-[1.85rem]">
                {t("portal.dv_title")}
              </h1>
              <p className="mt-0.5 text-sm text-slate-500">
                {t("portal.dv_subtitle", { venue: venue?.name ?? "—" })}
              </p>
            </div>
          </div>
        </section>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <StatTile label={t("portal.dv_total")} value={venueRows.length} icon={Monitor} />
          <StatTile label={t("portal.dv_active")} value={onlineCount} icon={Monitor} tone="green" />
          <StatTile label={t("portal.dv_offline")} value={venueRows.length - onlineCount} icon={WifiOff} />
          <StatTile label={t("portal.dv_allowed")} value={allowed} icon={ShieldCheck} />
        </div>

        <div className="mt-5 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-wrap items-center gap-2">
            {filters.map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setKind(f.id)}
                className={cn(
                  "inline-flex h-10 items-center gap-2 rounded-2xl px-4 text-[13px] font-semibold transition-colors",
                  kind === f.id
                    ? "bg-[#ef2436] text-white shadow-[0_10px_22px_-12px_rgba(239,36,54,0.9)]"
                    : "border border-slate-200/80 bg-white text-slate-700 shadow-sm hover:border-slate-300",
                )}
              >
                <f.icon className="size-4" strokeWidth={1.8} />
                {f.label}
              </button>
            ))}
          </div>
          <div className="flex items-center gap-2">
            {visibleChecked.length > 0 ? (
              <Button
                type="button"
                variant="outline"
                onClick={() => setDisconnecting(visibleChecked)}
                className="h-11 rounded-2xl border-red-200 bg-white text-[13px] font-semibold text-red-600 hover:bg-red-50 hover:text-red-700"
              >
                <Unplug className="size-4" />
                {t("portal.dv_disconnect_selected")} · {t("portal.dv_selected", { count: visibleChecked.length })}
              </Button>
            ) : null}
            {viewToggle}
            <Button asChild className="h-11 rounded-2xl bg-[#ef2436] px-6 text-sm font-semibold text-white shadow-[0_12px_24px_-12px_rgba(239,36,54,0.9)] hover:bg-[#d31028]">
              <Link to="/dashboard/downloads">
                <Plus className="size-4" />
                {t("portal.dv_add")}
              </Link>
            </Button>
          </div>
        </div>

        <section className={cn(card, "mt-4 overflow-hidden")}>
          {venueRows.length === 0 ? (
            <div className="flex min-h-64 flex-col items-center justify-center p-8 text-center">
              <span className="flex size-14 items-center justify-center rounded-2xl bg-rose-50 text-[#ef2436]">
                <Monitor className="size-6" strokeWidth={1.6} />
              </span>
              <p className="mt-4 text-sm font-semibold text-slate-800">{t("devices.empty_title")}</p>
              <p className="mt-1 max-w-sm text-[13px] text-slate-500">{t("devices.empty_hint")}</p>
            </div>
          ) : visible.length === 0 ? (
            <p className="py-14 text-center text-sm text-slate-500">{t("portal.dv_no_match")}</p>
          ) : view === "list" ? (
            <div className="overflow-x-auto p-2">
              <table className="w-full min-w-[920px] text-left">
                <thead>
                  <tr className="text-[12px] font-semibold text-slate-500 [&>th]:bg-slate-50/80 [&>th]:px-4 [&>th]:py-3 [&>th:first-child]:rounded-l-xl [&>th:last-child]:rounded-r-xl">
                    <th className="w-10">
                      <Checkbox
                        checked={allChecked}
                        onCheckedChange={(on) => {
                          setChecked((prev) => {
                            const next = new Set(prev);
                            for (const d of visible) {
                              if (on) next.add(d.id);
                              else next.delete(d.id);
                            }
                            return next;
                          });
                        }}
                        aria-label={t("portal.dv_select_all")}
                      />
                    </th>
                    <th>{t("portal.dv_col_device")}</th>
                    <th>{t("portal.dv_col_type")}</th>
                    <th>{t("portal.dv_col_location")}</th>
                    <th>{t("portal.dv_col_status")}</th>
                    <th>{t("portal.dv_col_version")}</th>
                    <th>{t("portal.dv_col_last_seen")}</th>
                    <th className="text-right">{t("portal.dv_col_actions")}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-sm">
                  {visible.map((device) => {
                    const Icon = deviceIcon(device);
                    return (
                      <tr key={device.id} className="transition-colors hover:bg-slate-50/60 [&>td]:px-4 [&>td]:py-3.5">
                        <td>
                          <Checkbox
                            checked={checked.has(device.id)}
                            onCheckedChange={(on) => toggleChecked(device.id, on === true)}
                            aria-label={t("portal.dv_select", { name: device.display_name })}
                          />
                        </td>
                        <td>
                          <button type="button" onClick={() => setSelected(device)} className="flex items-center gap-3 text-left">
                            <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-slate-50 text-slate-700 ring-1 ring-slate-100">
                              <Icon className="size-5" strokeWidth={1.6} />
                            </span>
                            <span className="min-w-0">
                              <span className="block truncate font-bold text-slate-900">{device.display_name}</span>
                              <span className="block truncate text-[12px] text-slate-400">
                                {device.os ?? t("devices.unknown")}
                              </span>
                            </span>
                          </button>
                        </td>
                        <td>{typePill(device)}</td>
                        <td>{locationPill(device)}</td>
                        <td>{statusPill(device)}</td>
                        <td className="text-[13px] text-slate-600">{device.app_version ?? "—"}</td>
                        <td>
                          <span className="inline-flex items-center gap-1.5 text-[13px] text-slate-600">
                            <CalendarDays className="size-4 text-slate-400" strokeWidth={1.8} />
                            {lastSeenLabel(device.last_seen_at, dateLocale, t("portal.today"), t("devices.time_never"))}
                          </span>
                        </td>
                        <td className="text-right">
                          <div className="flex justify-end">{actionsMenu(device)}</div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          ) : (
            <ul className="grid gap-4 p-4 sm:grid-cols-2 xl:grid-cols-3">
              {visible.map((device) => {
                const Icon = deviceIcon(device);
                return (
                  <li key={device.id} className="rounded-[1.2rem] border border-slate-200/70 bg-white p-4">
                    <div className="flex items-start gap-3">
                      <Checkbox
                        className="mt-1"
                        checked={checked.has(device.id)}
                        onCheckedChange={(on) => toggleChecked(device.id, on === true)}
                        aria-label={t("portal.dv_select", { name: device.display_name })}
                      />
                      <button type="button" onClick={() => setSelected(device)} className="flex min-w-0 flex-1 items-center gap-3 text-left">
                        <span className="flex size-12 shrink-0 items-center justify-center rounded-2xl bg-rose-50 text-[#ef2436]">
                          <Icon className="size-5" strokeWidth={1.6} />
                        </span>
                        <span className="min-w-0">
                          <span className="block truncate font-bold text-slate-900">{device.display_name}</span>
                          <span className="block truncate text-[12px] text-slate-400">{device.os ?? t("devices.unknown")}</span>
                        </span>
                      </button>
                      {actionsMenu(device)}
                    </div>
                    <div className="mt-4 flex flex-wrap items-center gap-2">
                      {typePill(device)}
                      {statusPill(device)}
                      {device.location_name?.trim() ? locationPill(device) : null}
                    </div>
                    <p className="mt-4 flex items-center gap-1.5 border-t border-slate-100 pt-3 text-[12px] text-slate-500">
                      <CalendarDays className="size-3.5 text-slate-400" />
                      {lastSeenLabel(device.last_seen_at, dateLocale, t("portal.today"), t("devices.time_never"))}
                      {device.app_version ? <span className="ml-auto text-slate-400">{device.app_version}</span> : null}
                    </p>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      </div>

      <Dialog open={Boolean(selected)} onOpenChange={(open) => !open && setSelected(null)}>
        <DialogContent className="rounded-2xl sm:max-w-xl">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Monitor className="size-5 text-[#ef2436]" />
              {selected?.display_name}
            </DialogTitle>
            <DialogDescription>{t("devices.details_description")}</DialogDescription>
          </DialogHeader>
          {selected && (
            <div className="grid gap-3 py-2 sm:grid-cols-2">
              <DeviceDetail iconKey="device_id" label={t("devices.detail_device_id")} value={selected.device_id} mono />
              <DeviceDetail iconKey="os" label={t("devices.detail_os")} value={selected.os ?? t("devices.unknown")} />
              <DeviceDetail
                iconKey="version"
                label={t("devices.detail_version")}
                value={selected.app_version ?? t("devices.unknown")}
              />
              <DeviceDetail
                iconKey="ip"
                label={t("devices.detail_ip")}
                value={selected.ip_address ?? t("devices.unavailable")}
                mono
              />
              <DeviceDetail
                iconKey="last_sync"
                label={t("devices.detail_last_sync")}
                value={exactTime(selected.last_sync_at, dateLocale)}
              />
              <DeviceDetail
                iconKey="last_active"
                label={t("devices.detail_last_active")}
                value={exactTime(selected.last_seen_at, dateLocale)}
              />
              <DeviceDetail
                iconKey="location"
                label={t("devices.detail_location")}
                value={selected.location_name ?? selected.venue.name}
              />
              <DeviceDetail
                iconKey="license"
                label={t("devices.detail_license")}
                value={selected.venue.license_key}
                mono
              />
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setSelected(null)}>
              {t("devices.close")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={Boolean(renaming)} onOpenChange={(open) => !open && setRenaming(null)}>
        <DialogContent className="rounded-2xl sm:max-w-md">
          <DialogHeader>
            <DialogTitle>{t("devices.rename_title")}</DialogTitle>
            <DialogDescription>{t("devices.rename_hint")}</DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            <label className="block space-y-1.5">
              <span className="text-xs font-medium text-slate-600">{t("devices.device_name")}</span>
              <Input value={name} onChange={(event) => setName(event.target.value)} maxLength={60} autoFocus />
            </label>
            <label className="block space-y-1.5">
              <span className="text-xs font-medium text-slate-600">{t("devices.location_label")}</span>
              <Input
                value={locationName}
                onChange={(event) => setLocationName(event.target.value)}
                maxLength={80}
                placeholder={t("devices.location_placeholder")}
                onKeyDown={(event) => {
                  if (event.key === "Enter") void saveRename();
                }}
              />
            </label>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setRenaming(null)}>
              {t("devices.cancel")}
            </Button>
            <Button
              onClick={() => void saveRename()}
              disabled={saving || !name.trim()}
              className="bg-[#ef2436] text-white hover:bg-[#d31028]"
            >
              {t("devices.save_name")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <AlertDialog open={disconnecting.length > 0} onOpenChange={(open) => !open && setDisconnecting([])}>
        <AlertDialogContent className="rounded-2xl">
          <AlertDialogHeader>
            <AlertDialogTitle>
              {disconnecting.length > 1
                ? t("portal.dv_disconnect_many_title", { count: disconnecting.length })
                : t("devices.disconnect_title", { name: disconnecting[0]?.display_name ?? "" })}
            </AlertDialogTitle>
            <AlertDialogDescription>{t("devices.disconnect_description")}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={saving}>{t("devices.cancel")}</AlertDialogCancel>
            <AlertDialogAction
              onClick={(event) => {
                event.preventDefault();
                void disconnect();
              }}
              disabled={saving}
              className="bg-red-600 text-white hover:bg-red-700"
            >
              {t("devices.disconnect_action")}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

function StatTile({
  label,
  value,
  icon: Icon,
  tone = "red",
}: {
  label: string;
  value: number;
  icon: LucideIcon;
  tone?: "red" | "green";
}) {
  return (
    <div className={cn(card, "flex items-center gap-4 p-4")}>
      <span
        className={cn(
          "flex size-14 shrink-0 items-center justify-center rounded-2xl",
          tone === "green" ? "bg-emerald-50 text-emerald-600" : "bg-rose-50 text-[#ef2436]",
        )}
      >
        <Icon className="size-6" strokeWidth={1.6} />
      </span>
      <div className="min-w-0">
        <p className="text-[1.7rem] font-bold leading-none tracking-tight text-slate-900">{value}</p>
        <p className="mt-1.5 truncate text-[13px] text-slate-600">{label}</p>
      </div>
    </div>
  );
}

function DeviceDetail({
  iconKey,
  label,
  value,
  mono = false,
}: {
  iconKey: string;
  label: string;
  value: string;
  mono?: boolean;
}) {
  const icons: Record<string, LucideIcon> = {
    device_id: Router,
    location: MapPin,
    last_sync: RefreshCw,
    last_active: Clock3,
  };
  const Icon = icons[iconKey] ?? Monitor;
  return (
    <div className="rounded-xl border border-slate-100 bg-slate-50 p-3">
      <p className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
        <Icon className="size-3.5 text-[#ef2436]" />
        {label}
      </p>
      <p className={cn("mt-1.5 break-all text-sm font-medium", mono && "font-mono text-xs")}>{value}</p>
    </div>
  );
}

import { useEffect, useMemo, useState, type ReactNode } from "react";
import type { LucideIcon } from "lucide-react";
import {
  Bluetooth,
  ChefHat,
  Filter,
  Loader2,
  Martini,
  Monitor,
  MoreHorizontal,
  Network,
  Pencil,
  Power,
  Printer,
  ReceiptText,
  Search,
  Smartphone,
  Trash2,
  Usb,
} from "lucide-react";
import { toast } from "sonner";
import { Input } from "@/components/ui/input.tsx";
import { Skeleton } from "@/components/ui/skeleton.tsx";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog.tsx";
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
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu.tsx";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select.tsx";
import { cn } from "@/lib/utils.ts";
import { supabase } from "@/lib/supabase.ts";
import { dashboardDateLocale } from "@/lib/dashboard-i18n.ts";
import { deletePrinter, updatePrinter } from "@/lib/supabase-pos/settings-ops.ts";
import type { DashboardPosDevice } from "@/lib/supabase-pos/device-presence.ts";
import { useDashboardLocale } from "@/pages/dashboard/_components/dashboard-locale-context.tsx";

const ONLINE_WINDOW_MS = 2 * 60 * 1000;

export type PrinterRow = {
  id: string;
  name: string;
  type: string;
  address: string;
  role: string;
  is_active: boolean;
  created_at: string;
};

const ROLE_META: Record<string, { icon: LucideIcon; className: string }> = {
  receipt: { icon: ReceiptText, className: "bg-rose-50 text-[#ef2436]" },
  kitchen: { icon: ChefHat, className: "bg-orange-50 text-orange-600" },
  bar: { icon: Martini, className: "bg-violet-50 text-violet-600" },
};

const CONNECTION_ICON: Record<string, LucideIcon> = {
  usb: Usb,
  network: Network,
  bluetooth: Bluetooth,
};

function deviceOnline(device: DashboardPosDevice) {
  return !device.disconnected_at && Date.now() - new Date(device.last_seen_at).getTime() <= ONLINE_WINDOW_MS;
}

function StatTile({ icon, value, label, tone }: { icon: ReactNode; value: number | string; label: string; tone: string }) {
  return (
    <div className="flex items-center gap-3.5 rounded-2xl border border-slate-200/70 bg-white p-4">
      <span className={cn("flex size-12 shrink-0 items-center justify-center rounded-2xl", tone)}>{icon}</span>
      <div className="min-w-0">
        <p className="text-[1.5rem] font-bold leading-tight text-slate-900">{value}</p>
        <p className="truncate text-[13px] text-slate-500">{label}</p>
      </div>
    </div>
  );
}

function StatusPill({ on, onLabel, offLabel }: { on: boolean; onLabel: string; offLabel: string }) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[12px] font-semibold",
        on ? "bg-emerald-50 text-emerald-600" : "bg-slate-100 text-slate-500",
      )}
    >
      <span className={cn("size-1.5 rounded-full", on ? "bg-emerald-500" : "bg-slate-400")} />
      {on ? onLabel : offLabel}
    </span>
  );
}

export function VenuePrintersSection({
  venueId,
  licenseKey,
  devices,
}: {
  venueId: string;
  licenseKey: string;
  devices: DashboardPosDevice[] | null;
}) {
  const { t, lang } = useDashboardLocale();
  const locale = dashboardDateLocale(lang);
  const [view, setView] = useState<"printers" | "devices">("printers");
  const [query, setQuery] = useState("");
  const [roleFilter, setRoleFilter] = useState("all");
  const [kindFilter, setKindFilter] = useState("all");
  const [printers, setPrinters] = useState<PrinterRow[] | null>(null);
  const [editing, setEditing] = useState<PrinterRow | null>(null);
  const [deleting, setDeleting] = useState<PrinterRow | null>(null);
  const [busy, setBusy] = useState(false);

  const load = async () => {
    const { data, error } = await supabase
      .from("pos_printers")
      .select("id, name, type, address, role, is_active, created_at")
      .eq("restaurant_id", venueId)
      .order("created_at", { ascending: true });
    setPrinters(error ? [] : ((data ?? []) as PrinterRow[]));
  };

  useEffect(() => {
    setPrinters(null);
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [venueId]);

  const roleLabel = (role: string) => {
    const key = `portal.vs_printer_role_${role}`;
    const label = t(key);
    return label === key ? role : label;
  };
  const connectionLabel = (type: string) => {
    const key = `portal.vp_conn_${type}`;
    const label = t(key);
    return label === key ? type : label;
  };

  const connected = (devices ?? []).filter((d) => !d.disconnected_at);
  const onlineCount = connected.filter(deviceOnline).length;
  const needle = query.trim().toLowerCase();

  const visiblePrinters = useMemo(
    () =>
      (printers ?? []).filter(
        (p) =>
          (roleFilter === "all" || p.role === roleFilter) &&
          (!needle || `${p.name} ${p.address}`.toLowerCase().includes(needle)),
      ),
    [printers, roleFilter, needle],
  );
  const visibleDevices = useMemo(
    () =>
      connected.filter((d) => {
        const kind = d.device_kind === "waiter_phone" ? "phone" : "pos";
        return (kindFilter === "all" || kind === kindFilter) &&
          (!needle || `${d.display_name} ${d.os ?? ""}`.toLowerCase().includes(needle));
      }),
    [connected, kindFilter, needle],
  );

  const saveEdit = async () => {
    if (!editing) return;
    const name = editing.name.trim();
    if (!name) {
      toast.error(t("portal.vp_name_required"));
      return;
    }
    setBusy(true);
    try {
      await updatePrinter({ licenseKey, printerId: editing.id, name, role: editing.role, address: editing.address.trim() });
      toast.success(t("portal.vp_saved"));
      setEditing(null);
      await load();
    } catch (reason) {
      toast.error(reason instanceof Error ? reason.message : t("portal.vs_save_failed"));
    } finally {
      setBusy(false);
    }
  };

  const toggleActive = async (printer: PrinterRow) => {
    const { error } = await supabase
      .from("pos_printers")
      .update({ is_active: !printer.is_active })
      .eq("id", printer.id)
      .eq("restaurant_id", venueId);
    if (error) {
      toast.error(error.message);
      return;
    }
    toast.success(printer.is_active ? t("portal.vp_deactivated") : t("portal.vp_activated"));
    await load();
  };

  const confirmDelete = async () => {
    if (!deleting) return;
    setBusy(true);
    try {
      await deletePrinter({ licenseKey, printerId: deleting.id });
      toast.success(t("portal.vp_deleted"));
      setDeleting(null);
      await load();
    } catch (reason) {
      toast.error(reason instanceof Error ? reason.message : t("portal.vs_save_failed"));
    } finally {
      setBusy(false);
    }
  };

  const tabs = [
    { id: "printers" as const, label: t("portal.vp_tab_printers"), icon: Printer },
    { id: "devices" as const, label: t("portal.vp_tab_devices"), icon: Monitor },
  ];

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        <StatTile icon={<Printer className="size-5" strokeWidth={1.7} />} value={printers?.length ?? "—"} label={t("portal.vp_printers")} tone="bg-rose-50 text-[#ef2436]" />
        <StatTile icon={<Monitor className="size-5" strokeWidth={1.7} />} value={devices ? connected.length : "—"} label={t("portal.vp_total_devices")} tone="bg-rose-50 text-[#ef2436]" />
        <StatTile
          icon={<span className="size-2.5 rounded-full bg-emerald-500" />}
          value={devices ? onlineCount : "—"}
          label={t("portal.vd_online")}
          tone="bg-emerald-50"
        />
        <StatTile
          icon={<span className="size-2.5 rounded-full bg-slate-400" />}
          value={devices ? connected.length - onlineCount : "—"}
          label={t("portal.vd_offline")}
          tone="bg-slate-100"
        />
      </div>

      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex gap-1 border-b border-slate-200/80">
          {tabs.map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setView(tab.id)}
              className={cn(
                "-mb-px inline-flex items-center gap-2 border-b-2 px-4 py-2.5 text-[13.5px] font-semibold transition-colors",
                view === tab.id ? "border-[#ef2436] text-[#ef2436]" : "border-transparent text-slate-600 hover:text-slate-900",
              )}
            >
              <tab.icon className="size-4" strokeWidth={1.8} />
              {tab.label}
            </button>
          ))}
        </div>
        <div className="flex gap-2.5">
          <label className="relative min-w-0 flex-1 lg:w-64 lg:flex-none">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-400" />
            <Input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={view === "printers" ? t("portal.vp_search_printer") : t("portal.dv_search")}
              className="h-10 rounded-xl border-slate-200 pl-9 text-[13px]"
            />
          </label>
          {view === "printers" ? (
            <Select value={roleFilter} onValueChange={setRoleFilter}>
              <SelectTrigger className="h-10 w-40 rounded-xl border-slate-200 text-[13px]">
                <span className="flex items-center gap-2">
                  <Filter className="size-4 text-slate-500" />
                  <SelectValue />
                </span>
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">{t("portal.vp_all_roles")}</SelectItem>
                {["receipt", "kitchen", "bar"].map((role) => (
                  <SelectItem key={role} value={role}>
                    {roleLabel(role)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          ) : (
            <Select value={kindFilter} onValueChange={setKindFilter}>
              <SelectTrigger className="h-10 w-40 rounded-xl border-slate-200 text-[13px]">
                <span className="flex items-center gap-2">
                  <Filter className="size-4 text-slate-500" />
                  <SelectValue />
                </span>
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">{t("portal.vp_all_types")}</SelectItem>
                <SelectItem value="pos">{t("portal.dv_type_pos")}</SelectItem>
                <SelectItem value="phone">{t("portal.dv_type_phone")}</SelectItem>
              </SelectContent>
            </Select>
          )}
        </div>
      </div>

      <div className="overflow-x-auto rounded-2xl border border-slate-200/70">
        {view === "printers" ? (
          <table className="w-full min-w-[720px] text-left text-[13px]">
            <thead className="bg-slate-50/80 text-[12.5px] font-semibold text-slate-600">
              <tr>
                <th className="px-4 py-3 pl-[4.5rem]">{t("portal.vp_col_name")}</th>
                <th className="px-4 py-3">{t("portal.vp_col_connection")}</th>
                <th className="px-4 py-3">{t("portal.vp_col_role")}</th>
                <th className="px-4 py-3">{t("portal.dv_col_status")}</th>
                <th className="px-4 py-3 text-center">{t("portal.dv_col_actions")}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {!printers ? (
                <tr>
                  <td colSpan={5} className="p-4">
                    <Skeleton className="h-20 rounded-xl" />
                  </td>
                </tr>
              ) : visiblePrinters.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-4 py-8 text-center text-slate-500">
                    {printers.length === 0 ? t("portal.vs_no_printers") : t("portal.vp_no_match")}
                  </td>
                </tr>
              ) : (
                visiblePrinters.map((printer) => {
                  const role = ROLE_META[printer.role] ?? ROLE_META.receipt;
                  const ConnIcon = CONNECTION_ICON[printer.type] ?? Printer;
                  return (
                    <tr key={printer.id}>
                      <td className="px-4 py-3">
                        <span className="flex items-center gap-3">
                          <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-slate-700">
                            <Printer className="size-5" strokeWidth={1.6} />
                          </span>
                          <span className="min-w-0">
                            <span className="block truncate font-semibold text-slate-900">{printer.name}</span>
                            <span className="block text-[11.5px] text-slate-400">
                              {t("portal.vp_added", {
                                date: new Date(printer.created_at).toLocaleDateString(locale, { dateStyle: "medium" }),
                              })}
                            </span>
                          </span>
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <span className="flex items-center gap-2.5">
                          <ConnIcon className="size-4 shrink-0 text-slate-500" strokeWidth={1.8} />
                          <span className="min-w-0">
                            <span className="block font-medium text-slate-800">{connectionLabel(printer.type)}</span>
                            <span className="block truncate text-[11.5px] text-slate-400">{printer.address || "—"}</span>
                          </span>
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <span className={cn("inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-[12px] font-semibold", role.className)}>
                          <role.icon className="size-3.5" />
                          {roleLabel(printer.role)}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <StatusPill on={printer.is_active} onLabel={t("portal.active")} offLabel={t("portal.vd_inactive")} />
                      </td>
                      <td className="px-4 py-3">
                        <span className="flex justify-center gap-2">
                          <button
                            type="button"
                            onClick={() => setEditing({ ...printer })}
                            aria-label={t("portal.vp_edit")}
                            className="flex size-9 items-center justify-center rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-50"
                          >
                            <Pencil className="size-4" />
                          </button>
                          <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                              <button
                                type="button"
                                aria-label={t("portal.dv_col_actions")}
                                className="flex size-9 items-center justify-center rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-50"
                              >
                                <MoreHorizontal className="size-4" />
                              </button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="end" className="w-48 rounded-xl">
                              <DropdownMenuItem onClick={() => void toggleActive(printer)}>
                                <Power className="size-4" />
                                {printer.is_active ? t("portal.vp_deactivate") : t("portal.vp_activate")}
                              </DropdownMenuItem>
                              <DropdownMenuItem onClick={() => setDeleting(printer)} className="text-[#ef2436] focus:text-[#ef2436]">
                                <Trash2 className="size-4" />
                                {t("portal.vp_delete")}
                              </DropdownMenuItem>
                            </DropdownMenuContent>
                          </DropdownMenu>
                        </span>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        ) : (
          <table className="w-full min-w-[720px] text-left text-[13px]">
            <thead className="bg-slate-50/80 text-[12.5px] font-semibold text-slate-600">
              <tr>
                <th className="px-4 py-3 pl-[4.5rem]">{t("portal.dv_col_device")}</th>
                <th className="px-4 py-3">{t("portal.dv_col_type")}</th>
                <th className="px-4 py-3">{t("portal.dv_col_version")}</th>
                <th className="px-4 py-3">{t("portal.dv_col_status")}</th>
                <th className="px-4 py-3">{t("portal.dv_col_last_seen")}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {!devices ? (
                <tr>
                  <td colSpan={5} className="p-4">
                    <Skeleton className="h-20 rounded-xl" />
                  </td>
                </tr>
              ) : visibleDevices.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-4 py-8 text-center text-slate-500">
                    {connected.length === 0 ? t("portal.vd_no_devices") : t("portal.dv_no_match")}
                  </td>
                </tr>
              ) : (
                visibleDevices.map((device) => {
                  const phone = device.device_kind === "waiter_phone";
                  return (
                    <tr key={device.id}>
                      <td className="px-4 py-3">
                        <span className="flex items-center gap-3">
                          <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-slate-700">
                            {phone ? <Smartphone className="size-5" strokeWidth={1.6} /> : <Monitor className="size-5" strokeWidth={1.6} />}
                          </span>
                          <span className="min-w-0">
                            <span className="block truncate font-semibold text-slate-900">{device.display_name}</span>
                            <span className="block truncate text-[11.5px] text-slate-400">{device.os || "—"}</span>
                          </span>
                        </span>
                      </td>
                      <td className="px-4 py-3 font-medium text-slate-700">
                        {phone ? t("portal.dv_type_phone") : t("portal.dv_type_pos")}
                      </td>
                      <td className="px-4 py-3 text-slate-600">{device.app_version ? `v${device.app_version}` : "—"}</td>
                      <td className="px-4 py-3">
                        <StatusPill on={deviceOnline(device)} onLabel={t("portal.vd_online")} offLabel={t("portal.vd_offline")} />
                      </td>
                      <td className="px-4 py-3 text-slate-500">
                        {new Date(device.last_seen_at).toLocaleString(locale, { dateStyle: "medium", timeStyle: "short" })}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        )}
      </div>

      <p className="rounded-xl bg-slate-50 px-3.5 py-2.5 text-[12px] text-slate-500">{t("portal.vs_printers_hint")}</p>

      <Dialog open={editing !== null} onOpenChange={(open) => !open && setEditing(null)}>
        <DialogContent className="rounded-2xl sm:max-w-md">
          <DialogHeader>
            <DialogTitle>{t("portal.vp_edit")}</DialogTitle>
          </DialogHeader>
          {editing ? (
            <div className="space-y-4">
              <label className="block">
                <span className="mb-1.5 block text-[12.5px] font-medium text-slate-700">{t("portal.vp_col_name")}</span>
                <Input
                  value={editing.name}
                  onChange={(e) => setEditing({ ...editing, name: e.target.value })}
                  className="h-10 rounded-xl"
                />
              </label>
              <div>
                <span className="mb-1.5 block text-[12.5px] font-medium text-slate-700">{t("portal.vp_col_role")}</span>
                <Select value={editing.role} onValueChange={(role) => setEditing({ ...editing, role })}>
                  <SelectTrigger className="h-10 w-full rounded-xl">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {["receipt", "kitchen", "bar"].map((role) => (
                      <SelectItem key={role} value={role}>
                        {roleLabel(role)}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <label className="block">
                <span className="mb-1.5 block text-[12.5px] font-medium text-slate-700">
                  {t("portal.vp_address", { connection: connectionLabel(editing.type) })}
                </span>
                <Input
                  value={editing.address}
                  onChange={(e) => setEditing({ ...editing, address: e.target.value })}
                  className="h-10 rounded-xl"
                />
              </label>
            </div>
          ) : null}
          <DialogFooter>
            <button
              type="button"
              onClick={() => setEditing(null)}
              className="h-10 rounded-xl border border-slate-200 px-4 text-[13px] font-semibold text-slate-700 hover:bg-slate-50"
            >
              {t("portal.vp_cancel")}
            </button>
            <button
              type="button"
              onClick={() => void saveEdit()}
              disabled={busy}
              className="inline-flex h-10 items-center gap-2 rounded-xl bg-[#ef2436] px-4 text-[13px] font-semibold text-white hover:bg-[#d31028] disabled:opacity-50"
            >
              {busy ? <Loader2 className="size-4 animate-spin" /> : null}
              {t("portal.vs_save")}
            </button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <AlertDialog open={deleting !== null} onOpenChange={(open) => !open && setDeleting(null)}>
        <AlertDialogContent className="rounded-2xl">
          <AlertDialogHeader>
            <AlertDialogTitle>{t("portal.vp_delete_title", { name: deleting?.name ?? "" })}</AlertDialogTitle>
            <AlertDialogDescription>{t("portal.vp_delete_desc")}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel className="rounded-xl">{t("portal.vp_cancel")}</AlertDialogCancel>
            <AlertDialogAction
              onClick={(e) => {
                e.preventDefault();
                void confirmDelete();
              }}
              disabled={busy}
              className="rounded-xl bg-[#ef2436] hover:bg-[#d31028]"
            >
              {t("portal.vp_delete")}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

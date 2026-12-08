import { useMemo, useState, type ReactNode } from "react";
import {
  Check,
  CheckCircle2,
  CloudCog,
  FileText,
  LayoutGrid,
  Loader2,
  Monitor,
  RefreshCw,
  Settings2,
  ShieldCheck,
  UtensilsCrossed,
  Users,
} from "lucide-react";
import { toast } from "sonner";
import { Switch } from "@/components/ui/switch.tsx";
import { cn } from "@/lib/utils.ts";
import { dashboardDateLocale } from "@/lib/dashboard-i18n.ts";
import type { DashboardPosDevice } from "@/lib/supabase-pos/device-presence.ts";
import type { DashboardRestaurant } from "@/hooks/use-dashboard-restaurant.ts";
import { useDashboardLocale } from "@/pages/dashboard/_components/dashboard-locale-context.tsx";

const SYNC_CATEGORIES = [
  { id: "menu", icon: UtensilsCrossed, titleKey: "portal.vsync_cat_menu", descKey: "portal.vsync_cat_menu_desc", required: true },
  { id: "tables", icon: LayoutGrid, titleKey: "portal.vsync_cat_tables", descKey: "portal.vsync_cat_tables_desc", required: true },
  { id: "users", icon: Users, titleKey: "portal.vsync_cat_users", descKey: "portal.vsync_cat_users_desc", required: true },
  { id: "settings", icon: Settings2, titleKey: "portal.vsync_cat_settings", descKey: "portal.vsync_cat_settings_desc", required: true },
  { id: "orders", icon: FileText, titleKey: "portal.vsync_cat_orders", descKey: "portal.vsync_cat_orders_desc", required: false },
] as const;

function formatSyncWhen(iso: string | null | undefined, locale: string, t: (k: string, o?: Record<string, unknown>) => string) {
  if (!iso) return t("portal.vs_never_synced");
  const d = new Date(iso);
  if (!Number.isFinite(d.getTime())) return t("portal.vs_never_synced");
  const now = new Date();
  const time = d.toLocaleTimeString(locale, { hour: "2-digit", minute: "2-digit" });
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const day = new Date(d.getFullYear(), d.getMonth(), d.getDate());
  const diff = (today.getTime() - day.getTime()) / 86_400_000;
  if (diff === 0) return t("portal.vu_today_at", { time });
  if (diff === 1) return t("portal.vu_yesterday_at", { time });
  return d.toLocaleString(locale, { dateStyle: "medium", timeStyle: "short" });
}

function Card({ title, action, children }: { title: string; action?: ReactNode; children: ReactNode }) {
  return (
    <section className="rounded-2xl border border-slate-200/70 bg-white p-4 sm:p-5">
      <div className="mb-4 flex items-center justify-between gap-2">
        <h3 className="text-[14.5px] font-semibold text-slate-900">{title}</h3>
        {action}
      </div>
      {children}
    </section>
  );
}

export function VenueDataSyncSection({
  venue,
  devices,
  onRefresh,
}: {
  venue: DashboardRestaurant;
  devices: DashboardPosDevice[] | null;
  onRefresh: () => Promise<void> | void;
}) {
  const { t, lang } = useDashboardLocale();
  const locale = dashboardDateLocale(lang);
  const [includeOrders, setIncludeOrders] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [showLog, setShowLog] = useState(false);

  const deviceRows = useMemo(() => devices ?? [], [devices]);
  const activeDevices = deviceRows.filter((d) => !d.disconnected_at).length;
  const totalDevices = deviceRows.length || venue.registeredDeviceIds.length;
  const lastSyncIso =
    venue.lastPosSyncAt ??
    deviceRows
      .map((d) => d.last_sync_at || d.last_seen_at)
      .filter(Boolean)
      .sort()
      .at(-1) ??
    null;
  const lastSyncLabel = formatSyncWhen(lastSyncIso, locale, t);
  const inSync = Boolean(lastSyncIso) && Date.now() - new Date(lastSyncIso!).getTime() < 24 * 60 * 60 * 1000;

  const history = useMemo(() => {
    return [...deviceRows]
      .map((d) => ({
        id: d.id,
        title: d.display_name || d.device_id,
        at: d.last_sync_at || d.last_seen_at,
        detail: d.os || d.app_version || "",
      }))
      .filter((row) => row.at)
      .sort((a, b) => new Date(b.at!).getTime() - new Date(a.at!).getTime())
      .slice(0, showLog ? 12 : 3);
  }, [deviceRows, showLog]);

  const refresh = async () => {
    setRefreshing(true);
    try {
      await onRefresh();
      toast.success(t("portal.vsync_refreshed"));
    } catch (reason) {
      toast.error(reason instanceof Error ? reason.message : t("portal.vs_save_failed"));
    } finally {
      setRefreshing(false);
    }
  };

  return (
    <div className="space-y-4">
      <div
        className={cn(
          "flex flex-col gap-3 rounded-2xl border px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between",
          inSync ? "border-emerald-200 bg-emerald-50/70" : "border-amber-200 bg-amber-50/70",
        )}
      >
        <div className="flex min-w-0 items-start gap-3">
          <span
            className={cn(
              "mt-0.5 flex size-9 shrink-0 items-center justify-center rounded-full",
              inSync ? "bg-emerald-100 text-emerald-600" : "bg-amber-100 text-amber-700",
            )}
          >
            {inSync ? <CheckCircle2 className="size-5" /> : <CloudCog className="size-5" />}
          </span>
          <div className="min-w-0">
            <p className={cn("text-[14px] font-semibold", inSync ? "text-emerald-800" : "text-amber-900")}>
              {inSync ? t("portal.vsync_in_sync") : t("portal.vsync_waiting")}
            </p>
            <p className={cn("mt-0.5 text-[12.5px]", inSync ? "text-emerald-700/80" : "text-amber-800/80")}>
              {inSync ? t("portal.vsync_in_sync_desc") : t("portal.vsync_waiting_desc")}
            </p>
          </div>
        </div>
        <div className="flex flex-wrap gap-x-5 gap-y-1 text-[12.5px] sm:justify-end">
          <span className="text-slate-600">
            <span className="font-medium text-slate-800">{t("portal.vs_last_sync")}:</span> {lastSyncLabel}
          </span>
          <span className="text-slate-600">
            <span className="font-medium text-slate-800">{t("portal.vsync_devices")}:</span>{" "}
            {devices ? `${activeDevices} / ${Math.max(totalDevices, activeDevices)}` : "—"}
          </span>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
        <Card title={t("portal.vsync_data_title")}>
          <ul className="space-y-2">
            {SYNC_CATEGORIES.map((cat) => {
              const checked = cat.required ? true : includeOrders;
              return (
                <li key={cat.id}>
                  <label
                    className={cn(
                      "flex items-start gap-3 rounded-xl border border-slate-200/80 px-3 py-3",
                      cat.required ? "cursor-default" : "cursor-pointer hover:bg-slate-50/80",
                    )}
                  >
                    <button
                      type="button"
                      disabled={cat.required}
                      onClick={() => !cat.required && setIncludeOrders((v) => !v)}
                      className={cn(
                        "mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-md border transition-colors",
                        checked
                          ? "border-[#ef2436] bg-[#ef2436] text-white"
                          : "border-slate-300 bg-white text-transparent",
                        cat.required && "opacity-90",
                      )}
                      aria-pressed={checked}
                    >
                      <Check className="size-3.5" strokeWidth={2.6} />
                    </button>
                    <span className="flex min-w-0 flex-1 items-start gap-2.5">
                      <cat.icon className="mt-0.5 size-4 shrink-0 text-slate-500" strokeWidth={1.8} />
                      <span className="min-w-0">
                        <span className="block text-[13px] font-semibold text-slate-900">{t(cat.titleKey)}</span>
                        <span className="mt-0.5 block text-[12px] leading-snug text-slate-500">{t(cat.descKey)}</span>
                      </span>
                    </span>
                  </label>
                </li>
              );
            })}
          </ul>

          <div className="mt-4 space-y-2">
            <button
              type="button"
              onClick={() => void refresh()}
              disabled={refreshing}
              className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-[#ef2436] text-[13.5px] font-semibold text-white shadow-sm shadow-rose-200 transition-colors hover:bg-[#d31028] disabled:opacity-50"
            >
              {refreshing ? <Loader2 className="size-4 animate-spin" /> : <RefreshCw className="size-4" />}
              {t("portal.vsync_now")}
            </button>
            <button
              type="button"
              onClick={() => setShowLog((v) => !v)}
              className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white text-[13.5px] font-semibold text-slate-700 transition-colors hover:bg-slate-50"
            >
              <FileText className="size-4" />
              {showLog ? t("portal.vsync_hide_log") : t("portal.vsync_view_log")}
            </button>
          </div>
        </Card>

        <div className="space-y-4">
          <Card title={t("portal.vsync_settings_title")}>
            <div className="space-y-3">
              <div className="flex items-start justify-between gap-3 rounded-xl border border-slate-200/80 px-3.5 py-3">
                <div className="min-w-0">
                  <p className="text-[13px] font-semibold text-slate-900">{t("portal.vsync_realtime")}</p>
                  <p className="mt-0.5 text-[12px] text-slate-500">{t("portal.vsync_realtime_desc")}</p>
                </div>
                <Switch checked disabled className="data-[state=checked]:border-[#ef2436] data-[state=checked]:bg-[#ef2436]" />
              </div>
              <div className="flex items-start justify-between gap-3 rounded-xl border border-slate-200/80 px-3.5 py-3">
                <div className="min-w-0">
                  <p className="text-[13px] font-semibold text-slate-900">{t("portal.vsync_startup")}</p>
                  <p className="mt-0.5 text-[12px] text-slate-500">{t("portal.vsync_startup_desc")}</p>
                </div>
                <Switch checked disabled className="data-[state=checked]:border-[#ef2436] data-[state=checked]:bg-[#ef2436]" />
              </div>
              <div className="flex items-start justify-between gap-3 rounded-xl border border-slate-200/80 px-3.5 py-3">
                <div className="min-w-0">
                  <p className="text-[13px] font-semibold text-slate-900">{t("portal.vsync_offline")}</p>
                  <p className="mt-0.5 text-[12px] text-slate-500">{t("portal.vsync_offline_desc")}</p>
                </div>
                <Switch checked disabled className="data-[state=checked]:border-[#ef2436] data-[state=checked]:bg-[#ef2436]" />
              </div>
              <p className="rounded-xl bg-slate-50 px-3.5 py-2.5 text-[12px] text-slate-500">{t("portal.vsync_settings_hint")}</p>
            </div>
          </Card>

          <Card
            title={t("portal.vsync_history_title")}
            action={
              history.length > 0 ? (
                <button
                  type="button"
                  onClick={() => setShowLog(true)}
                  className="text-[12.5px] font-semibold text-[#ef2436] hover:underline"
                >
                  {t("portal.vsync_full_history")}
                </button>
              ) : null
            }
          >
            {devices === null ? (
              <p className="text-[13px] text-slate-400">…</p>
            ) : history.length === 0 ? (
              <p className="rounded-xl border border-dashed border-slate-200 px-3 py-8 text-center text-[13px] text-slate-500">
                {t("portal.vsync_history_empty")}
              </p>
            ) : (
              <ul className="divide-y divide-slate-100">
                {history.map((row) => (
                  <li key={row.id} className="flex items-start gap-3 py-3 first:pt-0 last:pb-0">
                    <span className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-full bg-emerald-50 text-emerald-600">
                      <Monitor className="size-3.5" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-[13px] font-medium text-slate-900">{row.title}</span>
                      <span className="mt-0.5 block text-[12px] text-slate-500">
                        {formatSyncWhen(row.at, locale, t)}
                        {row.detail ? ` · ${row.detail}` : ""}
                      </span>
                    </span>
                    <ShieldCheck className="mt-1 size-4 shrink-0 text-emerald-500" />
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>
      </div>
    </div>
  );
}

import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowUpRight } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton.tsx";
import { cn } from "@/lib/utils.ts";
import { supabase } from "@/lib/supabase.ts";
import {
  fetchAllRestaurantsOwnedBySession,
  type OwnedRestaurantRow,
} from "@/lib/supabase-pos/phone-pos-session.ts";
import {
  effectiveMaxTerminals,
  parseRegisteredDeviceIds,
} from "@/lib/dashboard-overview-data.ts";
import { dashboardPlanLabel, dashboardTypeLabel } from "@/lib/dashboard-i18n.ts";
import type { DashboardRestaurant } from "@/hooks/use-dashboard-restaurant.ts";
import { useDashboardLocale } from "@/pages/dashboard/_components/dashboard-locale-context.tsx";
import { VenueLicensePanel } from "@/pages/dashboard/business-settings/venue-license.tsx";

function formatDate(iso: string | null | undefined, locale: string): string {
  if (!iso) return "—";
  const date = new Date(iso);
  if (!Number.isFinite(date.getTime())) return "—";
  return date.toLocaleDateString(locale, {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}

function getStatus(row: OwnedRestaurantRow): { labelKey: string; active: boolean } {
  const expiry = row.license_expiry ? new Date(row.license_expiry).getTime() : 0;
  const active = row.license_status === "active" && expiry > Date.now();
  if (active) return { labelKey: "licenses.status_active", active: true };
  if (row.license_status === "suspended") {
    return { labelKey: "licenses.status_suspended", active: false };
  }
  return { labelKey: "licenses.status_expired", active: false };
}

export default function DashboardLicensesPage() {
  const { lang, t } = useDashboardLocale();
  const locale = lang === "sq" ? "sq-AL" : "en-US";
  const [licenses, setLicenses] = useState<OwnedRestaurantRow[] | null>(null);
  const [staffCount, setStaffCount] = useState(0);
  const [reveal, setReveal] = useState(false);

  useEffect(() => {
    let cancelled = false;
    void fetchAllRestaurantsOwnedBySession()
      .then((rows) => {
        if (!cancelled) setLicenses(rows);
      })
      .catch(() => {
        if (!cancelled) setLicenses([]);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (licenses === null) return;
    const id = window.requestAnimationFrame(() => setReveal(true));
    return () => window.cancelAnimationFrame(id);
  }, [licenses]);

  const orderedLicenses = useMemo(() => {
    return [...(licenses ?? [])].sort((a, b) => {
      const aActive = getStatus(a).active ? 1 : 0;
      const bActive = getStatus(b).active ? 1 : 0;
      if (aActive !== bActive) return bActive - aActive;
      return String(b.created_at ?? "").localeCompare(String(a.created_at ?? ""));
    });
  }, [licenses]);

  const currentId = orderedLicenses[0]?.id;
  useEffect(() => {
    if (!currentId) return;
    let cancelled = false;
    void supabase
      .from("staff")
      .select("id", { count: "exact", head: true })
      .eq("restaurant_id", currentId)
      .then(({ count }) => {
        if (!cancelled) setStaffCount(count ?? 0);
      });
    return () => {
      cancelled = true;
    };
  }, [currentId]);

  if (licenses === null) {
    return (
      <div className="w-full space-y-5 px-4 pb-12 pt-16 sm:px-6 lg:px-8">
        <Skeleton className="h-28 rounded-[1.75rem]" />
        <Skeleton className="h-72 rounded-[1.75rem]" />
      </div>
    );
  }

  if (licenses.length === 0) {
    return (
      <div className="flex min-h-full w-full items-center justify-center bg-[radial-gradient(ellipse_at_top,_#e8f3ff_0%,_#f4f7fb_45%,_#eef2f7_100%)] px-6">
        <p className="text-base font-medium text-slate-500">{t("licenses.empty")}</p>
      </div>
    );
  }

  const current = orderedLicenses[0];
  const currentStatus = getStatus(current);
  const devices = parseRegisteredDeviceIds(current.registered_devices, current.device_id);
  const maxDevices = effectiveMaxTerminals(
    current.plan ?? "professional",
    current.max_terminals,
  );
  const venue: DashboardRestaurant = {
    id: current.id,
    name: current.name,
    type: current.type,
    address: current.address,
    currency: "EUR",
    plan: current.plan ?? "professional",
    licenseKey: current.license_key,
    licenseExpiry: current.license_expiry ?? "",
    licenseStatus: current.license_status ?? "",
    deviceId: current.device_id,
    registeredDeviceIds: devices,
    maxTerminals: maxDevices,
    lastPosSyncAt: null,
  };

  return (
    <div className="licenses-page relative min-h-full w-full overflow-x-hidden px-4 pb-14 pt-16 text-slate-900 sm:px-6 lg:px-8">
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_120%_80%_at_10%_-10%,_#d7ebff_0%,_transparent_55%),radial-gradient(ellipse_90%_70%_at_100%_0%,_#c8f1ef_0%,_transparent_50%),linear-gradient(180deg,_#f3f7fc_0%,_#eef2f7_100%)]"
      />
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 opacity-[0.35] [background-image:linear-gradient(rgba(15,40,80,0.04)_1px,transparent_1px),linear-gradient(90deg,rgba(15,40,80,0.04)_1px,transparent_1px)] [background-size:28px_28px] [mask-image:radial-gradient(ellipse_at_center,black_35%,transparent_80%)]"
      />

      <div
        className={cn(
          "relative w-full space-y-6 transition-all duration-700 ease-out",
          reveal ? "translate-y-0 opacity-100" : "translate-y-3 opacity-0",
        )}
      >
        <header className="space-y-2">
          <p className="text-[11px] font-semibold uppercase tracking-[0.28em] text-[#0a7ea4]">
            {t("licenses.eyebrow")}
          </p>
          <h1 className="font-sans text-[1.85rem] font-bold leading-tight tracking-tight text-[#0b1f3a] sm:text-4xl">
            {t("licenses.title")}
          </h1>
          <p className="max-w-2xl text-sm leading-relaxed text-slate-500 sm:text-[15px]">
            {t("licenses.subtitle")}
          </p>
        </header>

        <VenueLicensePanel
          venue={venue}
          licenseActive={currentStatus.active}
          locationCount={orderedLicenses.length}
          deviceCount={devices.length}
          staffCount={staffCount}
          maxDevices={maxDevices}
          expiryLabel={formatDate(current.license_expiry, locale)}
        />

        {/* History — mobile-first rows */}
        <section className="overflow-hidden rounded-[1.75rem] border border-slate-200/80 bg-white/90 shadow-[0_18px_50px_-40px_rgba(15,40,80,0.35)] backdrop-blur-sm">
          <div className="flex items-center justify-between gap-3 border-b border-slate-100 px-5 py-4 sm:px-6">
            <div>
              <h2 className="text-sm font-semibold text-[#0b1f3a]">{t("licenses.history_title")}</h2>
              <p className="mt-0.5 text-xs text-slate-500">{t("licenses.history_subtitle")}</p>
            </div>
            <span className="rounded-lg bg-slate-100 px-2.5 py-1 text-[11px] font-semibold tabular-nums text-slate-600">
              {orderedLicenses.length}
            </span>
          </div>

          <ul className="divide-y divide-slate-100">
            {orderedLicenses.map((row, index) => {
              const status = getStatus(row);
              return (
                <li
                  key={row.id}
                  className={cn(
                    "group px-5 py-4 transition-colors hover:bg-[#f7fbff] sm:px-6",
                    "animate-in fade-in slide-in-from-bottom-1 fill-mode-both",
                  )}
                  style={{ animationDelay: `${120 + index * 60}ms` }}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <code className="font-mono text-[12px] font-semibold tracking-wide text-[#1a3358] sm:text-[13px]">
                        {row.license_key.trim().toUpperCase()}
                      </code>
                      <p className="mt-1 text-sm font-medium text-slate-700">
                        {dashboardTypeLabel(row.type, lang)}
                        <span className="mx-1.5 text-slate-300">·</span>
                        {dashboardPlanLabel(row.plan ?? "professional", lang)}
                      </p>
                    </div>
                    <span
                      className={cn(
                        "inline-flex shrink-0 items-center gap-1.5 rounded-md px-2 py-1 text-[11px] font-semibold",
                        status.active
                          ? "bg-emerald-50 text-emerald-700"
                          : "bg-slate-100 text-slate-600",
                      )}
                    >
                      <span
                        className={cn(
                          "size-1.5 rounded-full",
                          status.active ? "bg-emerald-500" : "bg-slate-400",
                        )}
                      />
                      {t(status.labelKey)}
                    </span>
                  </div>
                  <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-500">
                    <span>
                      {t("licenses.field_activated")}:{" "}
                      <strong className="font-medium text-slate-700">
                        {formatDate(row.created_at, locale)}
                      </strong>
                    </span>
                    <span>
                      {t("licenses.field_expires")}:{" "}
                      <strong className="font-medium text-slate-700">
                        {formatDate(row.license_expiry, locale)}
                      </strong>
                    </span>
                    {index === 0 ? (
                      <Link
                        to="/dashboard/settings?tab=billing"
                        className="inline-flex items-center gap-1 font-medium text-[#0a7ea4] hover:text-[#06607e]"
                      >
                        {t("licenses.manage")}
                        <ArrowUpRight className="size-3.5" />
                      </Link>
                    ) : null}
                  </div>
                </li>
              );
            })}
          </ul>
        </section>
      </div>
    </div>
  );
}

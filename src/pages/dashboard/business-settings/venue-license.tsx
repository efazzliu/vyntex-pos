import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import type { LucideIcon } from "lucide-react";
import {
  ArrowUpRight,
  Building2,
  CalendarDays,
  Check,
  CreditCard,
  Crown,
  FileText,
  Layers,
  Monitor,
  PencilLine,
  Plus,
  RefreshCw,
  Users,
  Wallet,
} from "lucide-react";
import { cn } from "@/lib/utils.ts";
import type { DashboardRestaurant } from "@/hooks/use-dashboard-restaurant.ts";
import { dashboardPlanLabel } from "@/lib/dashboard-i18n.ts";
import {
  maxLocationsForPlan,
  maxStaffForPlan,
  normalizePlan,
  type PlanName,
} from "@/pages/pos/_lib/plan-features.ts";
import { useDashboardLocale } from "@/pages/dashboard/_components/dashboard-locale-context.tsx";
import { portalCard as card } from "@/pages/dashboard/_components/portal-chrome.tsx";

const UNLIMITED = 9999;

const FEATURES: Record<PlanName, string[]> = {
  starter: [
    "portal.vlic_feat_pos",
    "portal.vlic_feat_tables",
    "portal.vlic_feat_stock",
    "portal.vlic_feat_zreport",
    "portal.vlic_feat_roles",
    "portal.vlic_feat_sync",
  ],
  professional: [
    "portal.vlic_feat_pos",
    "portal.vlic_feat_tables",
    "portal.vlic_feat_printers",
    "portal.vlic_feat_split",
    "portal.vlic_feat_audit",
    "portal.vlic_feat_reports",
    "portal.vlic_feat_roles",
    "portal.vlic_feat_sync",
    "portal.vlic_feat_support",
  ],
  enterprise: [
    "portal.vlic_feat_pos",
    "portal.vlic_feat_multi",
    "portal.vlic_feat_supply",
    "portal.vlic_feat_dashboard",
    "portal.vlic_feat_reports",
    "portal.vlic_feat_audit",
    "portal.vlic_feat_roles",
    "portal.vlic_feat_sync",
    "portal.vlic_feat_support",
  ],
};

function daysUntil(iso: string | null | undefined) {
  if (!iso) return 0;
  const time = new Date(iso).getTime();
  if (!Number.isFinite(time)) return 0;
  return Math.max(0, Math.ceil((time - Date.now()) / 86_400_000));
}

function limitText(max: number) {
  return max >= UNLIMITED ? "∞" : String(max);
}

function usagePercent(used: number, max: number) {
  if (max <= 0) return 0;
  const cap = max >= UNLIMITED ? Math.max(used, 1) : max;
  return Math.max(0, Math.min(100, Math.round((used / cap) * 100)));
}

function SectionHead({
  icon: Icon,
  title,
  description,
  action,
}: {
  icon: LucideIcon;
  title: string;
  description: string;
  action?: ReactNode;
}) {
  return (
    <div className="mb-4 flex items-start justify-between gap-3">
      <div className="flex min-w-0 items-start gap-2.5">
        <span className="flex size-8 shrink-0 items-center justify-center rounded-xl border border-rose-100 bg-rose-50 text-[#ef2436]">
          <Icon className="size-4" strokeWidth={1.8} />
        </span>
        <div className="min-w-0">
          <h3 className="text-[14px] font-semibold tracking-[-0.02em] text-slate-900">{title}</h3>
          <p className="mt-0.5 text-[12px] text-slate-400">{description}</p>
        </div>
      </div>
      {action}
    </div>
  );
}

function UsageRow({
  icon: Icon,
  label,
  used,
  max,
}: {
  icon: LucideIcon;
  label: string;
  used: number;
  max: number;
}) {
  const pct = usagePercent(used, max);
  return (
    <div className="grid grid-cols-[7.5rem_minmax(0,1fr)_auto] items-center gap-3">
      <span className="inline-flex items-center gap-2 text-[13px] font-medium text-slate-700">
        <Icon className="size-4 text-[#ef2436]" strokeWidth={1.8} />
        {label}
      </span>
      <span className="h-2 overflow-hidden rounded-full bg-slate-100">
        <span className="block h-full rounded-full bg-[#ef2436]" style={{ width: `${pct}%` }} />
      </span>
      <span className="text-[12.5px] font-semibold tabular-nums text-slate-600">
        {used} / {limitText(max)}
      </span>
    </div>
  );
}

export function VenueLicensePanel({
  venue,
  licenseActive,
  locationCount,
  deviceCount,
  staffCount,
  maxDevices,
  expiryLabel,
}: {
  venue: DashboardRestaurant;
  licenseActive: boolean;
  locationCount: number;
  deviceCount: number;
  staffCount: number;
  maxDevices: number;
  expiryLabel: string;
}) {
  const { t, lang } = useDashboardLocale();
  const tier = normalizePlan(venue.plan);
  const planLabel = dashboardPlanLabel(venue.plan, lang);
  const maxLocations = maxLocationsForPlan(venue.plan);
  const maxStaff = maxStaffForPlan(venue.plan);
  const features = FEATURES[tier];
  const days = daysUntil(venue.licenseExpiry);
  const ringMax = 365;
  const ringPct = Math.max(0, Math.min(1, days / ringMax));
  const radius = 36;
  const circumference = 2 * Math.PI * radius;
  const taglineKey =
    tier === "enterprise"
      ? "portal.vlic_tagline_enterprise"
      : tier === "starter"
        ? "portal.vlic_tagline_starter"
        : "portal.vlic_tagline_professional";

  const stats: Array<{ icon: LucideIcon; value: string; label: string }> = [
    { icon: Building2, value: limitText(maxLocations), label: t("portal.vlic_locations") },
    { icon: Monitor, value: limitText(maxDevices), label: t("portal.vlic_devices") },
    { icon: Users, value: limitText(maxStaff), label: t("portal.vlic_staff") },
    { icon: Layers, value: String(features.length), label: t("portal.vlic_modules") },
  ];

  return (
    <div className="space-y-4">
      <div className="flex items-start gap-3 px-1">
        <span className="flex size-10 shrink-0 items-center justify-center rounded-2xl bg-rose-50 text-[#ef2436] ring-1 ring-rose-100">
          <PencilLine className="size-[18px]" strokeWidth={1.8} />
        </span>
        <div>
          <h2 className="text-[1.15rem] font-semibold tracking-[-0.03em] text-slate-900">
            {t("portal.vd_license")}
          </h2>
          <p className="text-[13px] text-slate-500">{t("portal.vlic_subtitle")}</p>
        </div>
      </div>

      <div className="grid gap-4 xl:grid-cols-[1.15fr_0.85fr]">
        <section className="relative overflow-hidden rounded-[1.35rem] bg-gradient-to-br from-[#ef2436] via-[#d31028] to-[#9f1239] p-5 text-white shadow-[0_16px_40px_-24px_rgba(159,18,57,0.8)]">
          <div className="pointer-events-none absolute -right-8 -top-10 size-40 rounded-full bg-white/10" />
          <div className="relative flex items-start justify-between gap-3">
            <div className="flex items-start gap-3">
              <span className="flex size-11 items-center justify-center rounded-full bg-white/15 ring-1 ring-white/25">
                <Crown className="size-5" strokeWidth={1.8} />
              </span>
              <div>
                <p className="text-[12px] text-white/75">{t("portal.vlic_current")}</p>
                <p className="text-[1.55rem] font-bold leading-tight tracking-[-0.03em]">{planLabel}</p>
                <p className="mt-1 max-w-sm text-[12.5px] text-white/75">{t(taglineKey)}</p>
              </div>
            </div>
            <Link
              to="/pricing"
              className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-xl bg-white px-3 text-[12.5px] font-semibold text-[#ef2436] shadow-sm hover:bg-rose-50"
            >
              <ArrowUpRight className="size-3.5" strokeWidth={2.2} />
              {t("portal.vlic_upgrade")}
            </Link>
          </div>
          <div className="relative mt-5 grid grid-cols-2 divide-x divide-white/15 border-t border-white/15 pt-4 sm:grid-cols-4">
            {stats.map((item) => (
              <div key={item.label} className="flex flex-col items-center gap-1 px-2 py-1 text-center">
                <item.icon className="size-4 text-white/80" strokeWidth={1.8} />
                <span className="text-[15px] font-bold leading-none">{item.value}</span>
                <span className="text-[11px] text-white/70">{item.label}</span>
              </div>
            ))}
          </div>
        </section>

        <section className={cn(card, "p-5")}>
          <div className="flex items-start justify-between gap-3">
            <span
              className={cn(
                "inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[12px] font-semibold",
                licenseActive ? "bg-emerald-50 text-emerald-600" : "bg-slate-100 text-slate-500",
              )}
            >
              <Check className="size-3.5" strokeWidth={2.4} />
              {licenseActive ? t("portal.vlic_active") : t("portal.vlic_inactive")}
            </span>
            <p className="truncate text-[12px] text-slate-400">
              {t("portal.vlic_license_id")}: {venue.licenseKey}
            </p>
          </div>
          <div className="mt-4 flex items-center gap-4">
            <div className="min-w-0 flex-1 space-y-3.5">
              <LicenseFact icon={CalendarDays} label={t("portal.vlic_period")} value={t("portal.vlic_until", { date: expiryLabel })} />
              <LicenseFact icon={RefreshCw} label={t("portal.vlic_renewal")} value={expiryLabel} />
              <LicenseFact icon={Wallet} label={t("portal.vlic_billing_cycle")} value={t("portal.vlic_cycle_unknown")} />
            </div>
            <div className="relative size-[5.5rem] shrink-0">
              <svg viewBox="0 0 88 88" className="size-full -rotate-90">
                <circle cx="44" cy="44" r={radius} fill="none" stroke="#fee2e2" strokeWidth="7" />
                <circle
                  cx="44"
                  cy="44"
                  r={radius}
                  fill="none"
                  stroke="#ef2436"
                  strokeWidth="7"
                  strokeLinecap="round"
                  strokeDasharray={circumference}
                  strokeDashoffset={circumference * (1 - ringPct)}
                />
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center">
                <span className="text-[1.15rem] font-bold leading-none text-[#ef2436]">{days}</span>
                <span className="mt-0.5 max-w-[4.2rem] text-center text-[9px] font-semibold uppercase leading-tight tracking-wide text-slate-400">
                  {t("portal.vlic_days_left")}
                </span>
              </div>
            </div>
          </div>
        </section>
      </div>

      <div className="grid gap-4 xl:grid-cols-2">
        <section className={cn(card, "p-5")}>
          <SectionHead icon={Layers} title={t("portal.vlic_usage")} description={t("portal.vlic_usage_desc")} />
          <div className="space-y-3.5">
            <UsageRow icon={Building2} label={t("portal.vlic_locations")} used={locationCount} max={maxLocations} />
            <UsageRow icon={Monitor} label={t("portal.vlic_devices")} used={deviceCount} max={maxDevices} />
            <UsageRow icon={Users} label={t("portal.vlic_staff")} used={staffCount} max={maxStaff} />
          </div>
        </section>

        <section className={cn(card, "p-5")}>
          <SectionHead icon={Layers} title={t("portal.vlic_features")} description={t("portal.vlic_features_desc")} />
          <ul className="grid gap-x-6 gap-y-2.5 sm:grid-cols-2">
            {features.map((key) => (
              <li key={key} className="flex items-center gap-2 text-[13px] text-slate-700">
                <Check className="size-4 shrink-0 text-emerald-500" strokeWidth={2.4} />
                {t(key)}
              </li>
            ))}
          </ul>
        </section>
      </div>

      <div className="grid gap-4 xl:grid-cols-2">
        <section className={cn(card, "p-5")}>
          <SectionHead
            icon={FileText}
            title={t("portal.vlic_invoices")}
            description={t("portal.vlic_invoices_desc")}
            action={
              <Link
                to="/dashboard/settings?tab=billing"
                className="inline-flex items-center gap-1.5 text-[12.5px] font-semibold text-[#ef2436] hover:text-[#d31028]"
              >
                <FileText className="size-3.5" />
                {t("portal.vlic_view_invoices")}
              </Link>
            }
          />
          <div className="overflow-hidden rounded-xl border border-slate-100">
            <div className="grid grid-cols-5 bg-slate-50 px-3 py-2 text-[11px] font-semibold uppercase tracking-wide text-slate-400">
              <span>{t("portal.vlic_col_invoice")}</span>
              <span>{t("portal.vlic_col_date")}</span>
              <span className="col-span-2">{t("portal.vlic_col_desc")}</span>
              <span className="text-right">{t("portal.vlic_col_status")}</span>
            </div>
            <p className="px-3 py-6 text-[13px] text-slate-500">{t("portal.vlic_no_invoices")}</p>
          </div>
        </section>

        <section className={cn(card, "p-5")}>
          <SectionHead icon={CreditCard} title={t("portal.vlic_payment")} description={t("portal.vlic_payment_desc")} />
          <div className="flex h-[4.5rem] items-center justify-between rounded-2xl border border-slate-200 px-4">
            <span className="text-[13px] font-medium text-slate-500">{t("portal.vlic_no_card")}</span>
          </div>
          <Link
            to="/dashboard/settings?tab=billing#payment-method"
            className="mt-3 flex h-11 items-center justify-center gap-2 rounded-2xl border border-dashed border-slate-200 text-[13px] font-semibold text-slate-600 hover:border-[#ef2436]/30 hover:bg-rose-50/40 hover:text-[#ef2436]"
          >
            <Plus className="size-4" />
            {t("portal.vlic_add_payment")}
          </Link>
        </section>
      </div>
    </div>
  );
}

function LicenseFact({ icon: Icon, label, value }: { icon: LucideIcon; label: string; value: string }) {
  return (
    <div className="flex items-start gap-2.5">
      <Icon className="mt-0.5 size-4 shrink-0 text-slate-400" strokeWidth={1.8} />
      <div className="min-w-0">
        <p className="text-[11.5px] text-slate-400">{label}</p>
        <p className="truncate text-[13px] font-semibold text-slate-800">{value}</p>
      </div>
    </div>
  );
}

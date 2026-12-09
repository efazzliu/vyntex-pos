import { useEffect, useId, useState, type ReactNode } from "react";
import { Link, useLocation } from "react-router-dom";
import {
  ArrowRight,
  BarChart3,
  Building2,
  CalendarDays,
  Check,
  CreditCard,
  Crown,
  FileText,
  History,
  Layers,
  MoreHorizontal,
  Phone,
  Plus,
  Puzzle,
  QrCode,
  Receipt,
  ShoppingCart,
  Wallet,
} from "lucide-react";
import type { DashboardRestaurant } from "@/hooks/use-dashboard-restaurant.ts";
import { dashboardDateLocale, dashboardPlanLabel } from "@/lib/dashboard-i18n.ts";
import { TIER_PRICES } from "@/lib/tier-prices.ts";
import {
  fetchAllRestaurantsOwnedBySession,
  type OwnedRestaurantRow,
} from "@/lib/supabase-pos/phone-pos-session.ts";
import { normalizePlan } from "@/pages/pos/_lib/plan-features.ts";
import { cn } from "@/lib/utils.ts";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu.tsx";
import { useDashboardLocale } from "@/pages/dashboard/_components/dashboard-locale-context.tsx";
import { DashboardHeaderLeading, portalShell as shell } from "@/pages/dashboard/_components/portal-chrome.tsx";

type Props = {
  restaurant: DashboardRestaurant;
  billingCheckoutUrl: string | null;
};

type BillTab = "licenses" | "addons" | "invoices" | "payments" | "details" | "methods";

const card = "rounded-[1.35rem] border border-slate-200/70 bg-white shadow-[0_10px_30px_-24px_rgba(15,23,42,0.35)]";

export function DashboardBillingSection({ restaurant, billingCheckoutUrl }: Props) {
  const { t, lang } = useDashboardLocale();
  const { hash } = useLocation();
  const [tab, setTab] = useState<BillTab>("licenses");
  const [rows, setRows] = useState<OwnedRestaurantRow[] | null>(null);
  const [selected, setSelected] = useState<string[]>([]);

  useEffect(() => {
    let cancelled = false;
    void fetchAllRestaurantsOwnedBySession()
      .then((list) => {
        if (cancelled) return;
        setRows(list);
        const activeIds = list.filter((row) => licenseActive(row)).map((row) => row.id);
        setSelected(activeIds.length ? activeIds : list[0] ? [list[0].id] : []);
      })
      .catch(() => {
        if (!cancelled) setRows([]);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (hash === "#payment-method") setTab("methods");
  }, [hash]);

  const licenses = rows ?? [];
  const activeRows = licenses.filter((row) => licenseActive(row));
  const addonLocations = licenses.filter((row) => row.mobile_access_enabled !== false).length;
  const plans = new Set(activeRows.map((row) => normalizePlan(row.plan ?? "")));
  const planLine =
    plans.size === 1
      ? `${dashboardPlanLabel([...plans][0] ?? "professional", lang)} Plan`
      : t("portal.bill_mixed");
  const nextExpiry = earliestExpiry(activeRows);
  const nextAmount = activeRows.reduce((sum, row) => sum + monthlyCatalog(row.plan), 0);
  const currency = restaurant.currency || "EUR";
  const payHref = billingCheckoutUrl ?? "/pricing";

  const tabs: Array<{ id: BillTab; label: string; icon: typeof Layers }> = [
    { id: "licenses", label: t("portal.bill_tab_subs"), icon: Layers },
    { id: "addons", label: t("portal.bill_tab_addons"), icon: Puzzle },
    { id: "invoices", label: t("portal.bill_tab_invoices"), icon: FileText },
    { id: "payments", label: t("portal.bill_tab_payments"), icon: Receipt },
    { id: "details", label: t("portal.bill_tab_details"), icon: History },
    { id: "methods", label: t("portal.bill_tab_methods"), icon: Wallet },
  ];

  const marketplace = [
    { id: "phone", icon: Phone, name: t("portal.bill_addon_phone"), desc: t("portal.bill_addon_phone_desc"), price: 19 },
    { id: "qr", icon: QrCode, name: t("portal.bill_addon_qr"), desc: t("portal.bill_addon_qr_desc"), price: 9 },
    { id: "online", icon: ShoppingCart, name: t("portal.bill_addon_online"), desc: t("portal.bill_addon_online_desc"), price: 29 },
    { id: "reports", icon: BarChart3, name: t("portal.bill_addon_reports"), desc: t("portal.bill_addon_reports_desc"), price: 15 },
  ];

  const toggle = (id: string) => {
    setSelected((current) => (current.includes(id) ? current.filter((item) => item !== id) : [...current, id]));
  };
  const allChecked = licenses.length > 0 && licenses.every((row) => selected.includes(row.id));

  return (
    <div className="min-h-full bg-[#f6f7fb] text-slate-900">
      <DashboardHeaderLeading>
        <nav className="flex min-w-0 items-center gap-1.5 text-[13px] text-slate-400">
          <Link to="/dashboard/restaurant-pos" className="truncate hover:text-slate-700">
            {t("portal.bill_crumb")}
          </Link>
          <span className="text-slate-300">/</span>
          <span className="truncate font-medium text-slate-700">{t("portal.bill_title")}</span>
        </nav>
      </DashboardHeaderLeading>

      <div className={cn(shell, "pt-5")}>
        <header className="mb-5">
          <h1 className="text-[1.65rem] font-bold tracking-tight text-slate-950">{t("portal.bill_title")}</h1>
          <p className="mt-1 text-[13.5px] text-slate-500">{t("portal.bill_subtitle")}</p>
        </header>

        <div className="grid gap-3.5 lg:grid-cols-3">
          <StatCard icon={Layers} label={t("portal.bill_active_licenses")} value={rows ? String(activeRows.length) : "—"} hint={rows ? planLine : "—"} />
          <StatCard icon={Puzzle} label={t("portal.bill_active_addons")} value={rows ? String(addonLocations) : "—"} hint={rows ? t("portal.bill_across", { count: addonLocations }) : "—"} />
          <StatCard icon={CalendarDays} label={t("portal.bill_next_payment")} value={rows ? money(nextAmount, currency, lang) : "—"} hint={nextExpiry ? formatShort(nextExpiry, lang) : "—"} />
        </div>

        <div className="mt-4 flex gap-1 overflow-x-auto pb-1">
          {tabs.map((item) => {
            const Icon = item.icon;
            const on = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={cn(
                  "inline-flex h-10 shrink-0 items-center gap-2 rounded-full px-3.5 text-[13px] font-semibold",
                  on ? "border border-[#ef2436]/70 bg-[#fff1f3] text-[#ef2436]" : "text-slate-700 hover:bg-white",
                )}
              >
                <Icon className="size-4" strokeWidth={1.8} />
                {item.label}
              </button>
            );
          })}
        </div>

        {tab === "licenses" ? (
          <div className="mt-3 grid items-start gap-4 xl:grid-cols-[minmax(0,1fr)_20.5rem]">
            <div className="space-y-4">
              <section className={cn(card, "p-4 sm:p-5")}>
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="flex items-start gap-2.5">
                    <span className="mt-0.5 flex size-9 items-center justify-center rounded-xl bg-[#fff1f3] text-[#ef2436]">
                      <Crown className="size-4" />
                    </span>
                    <div>
                      <h2 className="text-[15px] font-bold text-slate-950">
                        {t("portal.bill_your_licenses")} {rows ? `(${licenses.length})` : ""}
                      </h2>
                      <p className="mt-0.5 text-[12.5px] text-slate-500">{t("portal.bill_your_hint")}</p>
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <Link to="/pricing" className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 text-[12.5px] font-semibold text-slate-800 hover:bg-slate-50">
                      <Plus className="size-3.5" />
                      {t("portal.bill_add_license")}
                    </Link>
                    <PayLink href={payHref} external={Boolean(billingCheckoutUrl)} className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-[#ef2436] px-3 text-[12.5px] font-semibold text-white hover:bg-[#d31028]">
                      <CreditCard className="size-3.5" />
                      {t("portal.bill_pay_selected", { count: selected.length })}
                    </PayLink>
                  </div>
                </div>

                <div className="mt-4 overflow-hidden rounded-2xl border border-slate-100">
                  <div className="overflow-x-auto">
                    <table className="w-full min-w-[680px] text-left text-[13px]">
                      <thead>
                        <tr className="bg-[#f8fafc] text-[11px] font-semibold uppercase tracking-[0.04em] text-slate-400">
                          <th className="w-10 px-3 py-3">
                            <CheckBox checked={allChecked} onClick={() => setSelected(allChecked ? [] : licenses.map((row) => row.id))} />
                          </th>
                          <th className="py-3 pr-3">{t("portal.bill_col_location")}</th>
                          <th className="py-3 pr-3">{t("portal.bill_col_plan")}</th>
                          <th className="py-3 pr-3">{t("portal.bill_col_price")}</th>
                          <th className="py-3 pr-3">{t("portal.bill_col_status")}</th>
                          <th className="py-3 pr-3">{t("portal.bill_col_renewal")}</th>
                          <th className="w-10 py-3 pr-3" />
                        </tr>
                      </thead>
                      <tbody>
                        {licenses.map((row) => {
                          const planId = normalizePlan(row.plan ?? "");
                          const active = licenseActive(row);
                          return (
                            <tr key={row.id} className="border-t border-slate-100">
                              <td className="px-3 py-3.5">
                                <CheckBox checked={selected.includes(row.id)} onClick={() => toggle(row.id)} />
                              </td>
                              <td className="py-3.5 pr-3">
                                <span className="flex items-center gap-2.5 font-semibold text-slate-800">
                                  <span className="flex size-8 items-center justify-center rounded-lg bg-[#fff1f3] text-[#ef2436]">
                                    <Building2 className="size-3.5" />
                                  </span>
                                  <span className="max-w-[13rem] truncate">{row.name}</span>
                                </span>
                              </td>
                              <td className="py-3.5 pr-3">
                                <span className={cn("text-[13px] font-semibold", planId === "professional" && "text-[#ef2436]", planId === "enterprise" && "text-violet-600", planId === "starter" && "text-slate-400")}>
                                  {dashboardPlanLabel(planId, lang)}
                                </span>
                              </td>
                              <td className="py-3.5 pr-3 font-semibold text-slate-800">
                                {t("portal.bill_per_mo", { amount: money(monthlyCatalog(row.plan), currency, lang) })}
                              </td>
                              <td className="py-3.5 pr-3">
                                <span className={cn("inline-flex items-center gap-1.5 text-[12.5px] font-semibold", active ? "text-emerald-600" : "text-slate-400")}>
                                  <span className={cn("size-1.5 rounded-full", active ? "bg-emerald-500" : "bg-slate-300")} />
                                  {active ? t("portal.bill_active") : t("portal.bill_inactive")}
                                </span>
                              </td>
                              <td className="py-3.5 pr-3 text-slate-600">{row.license_expiry ? formatShort(row.license_expiry, lang) : "—"}</td>
                              <td className="py-3.5 pr-2 text-right">
                                <DropdownMenu>
                                  <DropdownMenuTrigger asChild>
                                    <button type="button" className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700" aria-label={t("portal.bill_col_action")}>
                                      <MoreHorizontal className="size-4" />
                                    </button>
                                  </DropdownMenuTrigger>
                                  <DropdownMenuContent align="end" className="w-44 rounded-xl">
                                    <DropdownMenuItem asChild>
                                      <Link to={`/dashboard/business-settings/${row.id}`}>{t("portal.bill_open_location")}</Link>
                                    </DropdownMenuItem>
                                    <DropdownMenuItem asChild>
                                      {billingCheckoutUrl ? (
                                        <a href={billingCheckoutUrl} target="_blank" rel="noreferrer">{t("portal.bill_pay")}</a>
                                      ) : (
                                        <Link to="/pricing">{t("portal.bill_pay")}</Link>
                                      )}
                                    </DropdownMenuItem>
                                  </DropdownMenuContent>
                                </DropdownMenu>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                  {rows && licenses.length === 0 ? (
                    <p className="px-4 py-10 text-center text-[13px] text-slate-500">{t("portal.bill_empty_licenses")}</p>
                  ) : null}
                </div>
              </section>

              <InvoicesCard
                title={t("portal.bill_recent")}
                action={t("portal.bill_view_all")}
                empty={t("portal.bill_empty_invoices")}
                onViewAll={() => setTab("invoices")}
                columns={[t("portal.bill_col_invoice"), t("portal.bill_col_date"), t("portal.bill_col_desc"), t("portal.bill_col_amount"), t("portal.bill_col_status")]}
              />
            </div>

            <aside className="space-y-4">
              <UpgradeCard title={t("portal.bill_upgrade_title")} body={t("portal.bill_upgrade_body")} action={t("portal.bill_upgrade_now")} />
              <AddonMarket
                title={t("portal.bill_addons_title")}
                hint={t("portal.bill_addons_hint")}
                items={marketplace}
                add={t("portal.bill_addon_add")}
                viewAll={t("portal.bill_view_addons")}
                onViewAll={() => setTab("addons")}
                payHref={payHref}
                external={Boolean(billingCheckoutUrl)}
                formatPrice={(value) => t("portal.bill_per_mo", { amount: money(value, currency, lang) })}
              />
            </aside>
          </div>
        ) : null}

        {tab === "addons" ? (
          <div className="mt-3 max-w-xl">
            <AddonMarket
              title={t("portal.bill_addons_title")}
              hint={t("portal.bill_addons_hint")}
              items={marketplace}
              add={t("portal.bill_addon_add")}
              viewAll={t("portal.bill_view_addons")}
              onViewAll={() => setTab("addons")}
              payHref={payHref}
              external={Boolean(billingCheckoutUrl)}
              formatPrice={(value) => t("portal.bill_per_mo", { amount: money(value, currency, lang) })}
            />
          </div>
        ) : null}

        {tab === "invoices" || tab === "payments" ? (
          <div className="mt-3">
            <InvoicesCard
              title={tab === "invoices" ? t("portal.bill_tab_invoices") : t("portal.bill_tab_payments")}
              action={t("portal.bill_view_all")}
              empty={tab === "invoices" ? t("portal.bill_empty_invoices") : t("portal.bill_empty_payments")}
              onViewAll={() => setTab("invoices")}
              columns={[t("portal.bill_col_invoice"), t("portal.bill_col_date"), t("portal.bill_col_desc"), t("portal.bill_col_amount"), t("portal.bill_col_status")]}
            />
          </div>
        ) : null}

        {tab === "details" ? (
          <section className={cn(card, "mt-3 max-w-xl p-5")}>
            <h2 className="text-[15px] font-bold">{t("portal.bill_details")}</h2>
            <dl className="mt-4 space-y-3 text-[13px]">
              <Info label={t("portal.bill_plan")} value={planLine} />
              <Info label={t("portal.bill_cycle")} value={t("portal.bill_yearly")} />
              <Info label={t("portal.bill_next_row")} value={nextExpiry ? formatShort(nextExpiry, lang) : "—"} />
              <Info label={t("portal.bill_total")} value={rows ? money(nextAmount, currency, lang) : "—"} />
            </dl>
          </section>
        ) : null}

        {tab === "methods" ? (
          <section id="payment-method" className={cn(card, "mt-3 max-w-xl scroll-mt-6 p-5")}>
            <h2 className="text-[15px] font-bold">{t("portal.bill_tab_methods")}</h2>
            <p className="mt-3 text-[13px] text-slate-500">{t("portal.bill_no_card")}</p>
            <PayLink href={payHref} external={Boolean(billingCheckoutUrl)} className="mt-4 inline-flex h-10 items-center rounded-xl bg-[#ef2436] px-4 text-[13px] font-semibold text-white hover:bg-[#d31028]">
              {t("portal.bill_update_payment")}
            </PayLink>
          </section>
        ) : null}
      </div>
    </div>
  );
}

function Hills({ check = true }: { check?: boolean }) {
  const uid = useId().replace(/:/g, "");
  const lines = [
    "M20 92C70 62 110 78 160 58C210 38 250 22 300 34C330 40 350 28 360 22",
    "M28 104C78 76 118 90 168 72C218 54 256 40 308 50C336 56 352 46 360 40",
    "M36 116C86 90 126 102 176 86C226 70 264 58 314 66C340 70 354 62 360 58",
    "M48 126C96 104 136 114 184 100C232 86 270 76 320 82C344 85 356 78 360 74",
    "M64 134C108 116 146 124 194 112C242 100 278 92 326 96C346 98 356 94 360 90",
    "M86 140C124 128 160 132 206 122C250 112 284 106 332 108C348 109 356 106 360 104",
  ];
  return (
    <>
      <svg className="pointer-events-none absolute bottom-0 right-0 h-[92%] w-[64%]" viewBox="0 0 360 160" preserveAspectRatio="xMaxYMax slice" aria-hidden>
        <defs>
          <linearGradient id={`${uid}-a`} x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor="#ffe4ea" stopOpacity="0" />
            <stop offset="42%" stopColor="#ffc9d6" />
            <stop offset="100%" stopColor="#ff9aaf" />
          </linearGradient>
          <linearGradient id={`${uid}-b`} x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor="#ffb4c6" stopOpacity="0" />
            <stop offset="55%" stopColor="#ff6f8c" />
            <stop offset="100%" stopColor="#ff4d6d" />
          </linearGradient>
          <linearGradient id={`${uid}-c`} x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor="#ff7d98" stopOpacity="0" />
            <stop offset="100%" stopColor="#ef2436" />
          </linearGradient>
          <clipPath id={`${uid}-clip`}>
            <path d="M30 160C80 112 120 96 180 108C248 122 246 58 312 46C340 38 360 62 360 62V160H30Z" />
          </clipPath>
        </defs>
        <g clipPath={`url(#${uid}-clip)`}>
          <rect width="360" height="160" fill={`url(#${uid}-a)`} />
          <path fill={`url(#${uid}-b)`} d="M70 160C120 118 160 106 220 116C276 126 292 88 360 80V160H70Z" />
          <path fill={`url(#${uid}-c)`} d="M140 160C180 134 220 126 270 132C312 136 336 118 360 112V160H140Z" />
          {lines.map((d) => (
            <path key={d} d={d} fill="none" stroke="#fff" strokeOpacity="0.55" strokeWidth="1.15" strokeLinecap="round" />
          ))}
        </g>
      </svg>
      {check ? <Check className="pointer-events-none absolute bottom-[18%] right-[6%] size-6 text-white drop-shadow-[0_1px_2px_rgba(180,20,40,0.35)]" strokeWidth={2.8} /> : null}
    </>
  );
}

function StatCard({ icon: Icon, label, value, hint }: { icon: typeof Layers; label: string; value: string; hint: string }) {
  return (
    <article className="relative min-h-[122px] overflow-hidden rounded-[1.35rem] border border-slate-200/70 bg-white px-4 py-3.5 shadow-[0_10px_30px_-24px_rgba(239,36,54,0.45)]">
      <Hills />
      <div className="relative z-[1] flex items-start gap-2.5">
        <Icon className="mt-0.5 size-[18px] shrink-0 text-[#ef2436]" strokeWidth={1.9} />
        <div className="min-w-0">
          <p className="text-[13px] font-medium text-slate-600">{label}</p>
          <p className="mt-1 text-[1.75rem] font-bold leading-none tracking-tight text-slate-950">{value}</p>
          <p className="mt-1.5 text-[13px] text-slate-400">{hint}</p>
        </div>
      </div>
    </article>
  );
}

function CheckBox({ checked, onClick }: { checked: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={checked}
      className={cn("flex size-[18px] items-center justify-center rounded-[5px] border", checked ? "border-[#ef2436] bg-[#ef2436] text-white" : "border-slate-300 bg-white")}
    >
      {checked ? <Check className="size-3" strokeWidth={3} /> : null}
    </button>
  );
}

function UpgradeCard({ title, body, action }: { title: string; body: string; action: string }) {
  return (
    <section className="relative min-h-[132px] overflow-hidden rounded-[1.35rem] border border-rose-100 bg-white p-4 shadow-[0_10px_30px_-24px_rgba(239,36,54,0.4)]">
      <Hills />
      <div className="relative z-[1] flex items-start gap-3 pr-[7.5rem]">
        <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-[#fff1f3] text-[#ef2436]">
          <Crown className="size-4" />
        </span>
        <div>
          <h2 className="text-[15px] font-bold leading-tight text-slate-950">{title}</h2>
          <p className="mt-1 text-[12px] leading-snug text-slate-500">{body}</p>
        </div>
      </div>
      <Link to="/pricing" className="absolute bottom-4 right-4 z-[1] inline-flex h-9 items-center gap-1 rounded-xl bg-white px-3 text-[12.5px] font-semibold text-[#ef2436] shadow-sm ring-1 ring-rose-100">
        {action}
        <ArrowRight className="size-3.5" />
      </Link>
    </section>
  );
}

function AddonMarket({
  title,
  hint,
  items,
  add,
  viewAll,
  onViewAll,
  payHref,
  external,
  formatPrice,
}: {
  title: string;
  hint: string;
  items: Array<{ id: string; icon: typeof Phone; name: string; desc: string; price: number }>;
  add: string;
  viewAll: string;
  onViewAll: () => void;
  payHref: string;
  external: boolean;
  formatPrice: (value: number) => string;
}) {
  return (
    <section className={cn(card, "p-5")}>
      <div className="flex items-center gap-2">
        <Puzzle className="size-4 text-[#ef2436]" />
        <h2 className="text-[15px] font-bold text-slate-950">{title}</h2>
      </div>
      <p className="mt-1 text-[12.5px] text-slate-500">{hint}</p>
      <div className="mt-4 space-y-3.5">
        {items.map((item) => {
          const Icon = item.icon;
          return (
            <div key={item.id} className="flex items-center gap-3">
              <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-[#fff1f3] text-[#ef2436]">
                <Icon className="size-4" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-[13px] font-semibold text-slate-800">{item.name}</span>
                <span className="block text-[12px] leading-snug text-slate-500">{item.desc}</span>
              </span>
              <span className="shrink-0 text-[12px] font-bold text-slate-900">{formatPrice(item.price)}</span>
              <PayLink href={payHref} external={external} className="inline-flex h-8 shrink-0 items-center rounded-lg bg-[#fff1f3] px-2.5 text-[12px] font-semibold text-[#ef2436] hover:bg-[#ffe4e8]">
                + {add}
              </PayLink>
            </div>
          );
        })}
      </div>
      <button type="button" onClick={onViewAll} className="mx-auto mt-5 flex h-9 items-center gap-1 rounded-full border border-rose-100 px-4 text-[12.5px] font-semibold text-[#ef2436] hover:bg-[#fff1f3]">
        {viewAll}
        <ArrowRight className="size-3.5" />
      </button>
    </section>
  );
}

function InvoicesCard({
  title,
  action,
  empty,
  columns,
  onViewAll,
}: {
  title: string;
  action: string;
  empty: string;
  columns: string[];
  onViewAll: () => void;
}) {
  return (
    <section className={cn(card, "p-4 sm:p-5")}>
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <span className="flex size-9 items-center justify-center rounded-full bg-[#ef2436] text-white">
            <FileText className="size-4" />
          </span>
          <h2 className="text-[15px] font-bold text-slate-950">{title}</h2>
        </div>
        <button type="button" onClick={onViewAll} className="inline-flex items-center gap-1 text-[12.5px] font-semibold text-[#ef2436]">
          {action}
          <ArrowRight className="size-3.5" />
        </button>
      </div>
      <div className="mt-4 overflow-hidden rounded-2xl border border-slate-100">
        <div className="hidden grid-cols-5 bg-[#f8fafc] px-4 py-2.5 text-[11px] font-semibold uppercase tracking-[0.04em] text-slate-400 sm:grid">
          {columns.map((column) => (
            <span key={column}>{column}</span>
          ))}
        </div>
        <p className="px-4 py-10 text-center text-[13px] text-slate-500">{empty}</p>
      </div>
    </section>
  );
}

function Info({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between gap-3 border-b border-slate-100 pb-3 last:border-0">
      <dt className="text-slate-500">{label}</dt>
      <dd className="font-semibold text-slate-800">{value}</dd>
    </div>
  );
}

function PayLink({ href, external, className, children }: { href: string; external: boolean; className: string; children: ReactNode }) {
  if (external) {
    return (
      <a href={href} target="_blank" rel="noreferrer" className={className}>
        {children}
      </a>
    );
  }
  return (
    <Link to={href} className={className}>
      {children}
    </Link>
  );
}

function monthlyCatalog(plan: string | null) {
  return TIER_PRICES[normalizePlan(plan ?? "")].annual;
}

function licenseActive(row: OwnedRestaurantRow) {
  const time = row.license_expiry ? new Date(row.license_expiry).getTime() : NaN;
  return row.license_status === "active" && Number.isFinite(time) && time > Date.now();
}

function earliestExpiry(rows: OwnedRestaurantRow[]) {
  const times = rows
    .map((row) => (row.license_expiry ? new Date(row.license_expiry).getTime() : NaN))
    .filter((time) => Number.isFinite(time));
  if (times.length === 0) return null;
  return new Date(Math.min(...times)).toISOString();
}

function formatShort(iso: string, lang: string) {
  const date = new Date(iso);
  if (!Number.isFinite(date.getTime())) return "—";
  return date.toLocaleDateString(dashboardDateLocale(lang), { year: "numeric", month: "short", day: "numeric" });
}

function money(value: number, currency: string, lang: string) {
  try {
    return new Intl.NumberFormat(lang === "sq" ? "sq-AL" : "en-US", {
      style: "currency",
      currency: currency || "EUR",
      maximumFractionDigits: 2,
    }).format(value);
  } catch {
    return `${value.toFixed(2)} ${currency}`;
  }
}

import { useTranslation } from "react-i18next";
import {
  BarChart3,
  Boxes,
  Building2,
  CalendarClock,
  Check,
  ChefHat,
  Crown,
  FileSpreadsheet,
  FileText,
  Headphones,
  Layers,
  LayoutGrid,
  MapPin,
  Monitor,
  Package,
  Palette,
  Plug,
  Printer,
  Receipt,
  ScrollText,
  Shield,
  Store,
  Truck,
  Users,
  Utensils,
  type LucideIcon,
} from "lucide-react";
import { cn } from "@/lib/utils.ts";

type PlanId = "starter" | "professional" | "enterprise";
type CellValue = boolean | string;

type ComparisonRow = {
  id: string;
  Icon: LucideIcon;
  values: Record<PlanId, CellValue>;
};

/**
 * Matrix aligned to existing Features plan items — no new product claims.
 * `true` = included, `false` = not included, `string` = limit/value key under
 * `featuresPage.comparison.values.<key>`.
 */
const COMPARISON_ROWS: ComparisonRow[] = [
  { id: "locations", Icon: MapPin, values: { starter: "loc1", professional: "loc1", enterprise: "locMulti" } },
  { id: "staff", Icon: Users, values: { starter: "staff5", professional: "staff25", enterprise: "staffCustom" } },
  { id: "terminals", Icon: Monitor, values: { starter: "term1", professional: "term5", enterprise: "term50" } },
  { id: "printers", Icon: Printer, values: { starter: "print1", professional: "printMulti", enterprise: true } },
  { id: "floors", Icon: LayoutGrid, values: { starter: "floor1", professional: "floorMulti", enterprise: true } },
  { id: "basicInventory", Icon: Package, values: { starter: true, professional: true, enterprise: true } },
  { id: "advancedInventory", Icon: Boxes, values: { starter: false, professional: true, enterprise: true } },
  { id: "basicZReport", Icon: FileText, values: { starter: true, professional: true, enterprise: true } },
  { id: "dailyReports", Icon: BarChart3, values: { starter: true, professional: true, enterprise: true } },
  { id: "splitDebt", Icon: Receipt, values: { starter: false, professional: true, enterprise: true } },
  { id: "kds", Icon: ChefHat, values: { starter: false, professional: "kdsSoon", enterprise: "kdsSoon" } },
  { id: "advancedZExports", Icon: FileSpreadsheet, values: { starter: false, professional: true, enterprise: true } },
  { id: "detailedAnalytics", Icon: BarChart3, values: { starter: false, professional: true, enterprise: true } },
  { id: "supply", Icon: Truck, values: { starter: false, professional: false, enterprise: true } },
  { id: "recipesCosting", Icon: Utensils, values: { starter: false, professional: false, enterprise: true } },
  { id: "customScheduledReports", Icon: CalendarClock, values: { starter: false, professional: false, enterprise: true } },
  { id: "apiWebhooks", Icon: Plug, values: { starter: false, professional: false, enterprise: "apiSoon" } },
  { id: "advancedRoles", Icon: Shield, values: { starter: false, professional: false, enterprise: true } },
  { id: "detailedAudit", Icon: ScrollText, values: { starter: false, professional: false, enterprise: true } },
  { id: "whiteLabel", Icon: Palette, values: { starter: false, professional: false, enterprise: "wlSoon" } },
  { id: "prioritySla", Icon: Headphones, values: { starter: false, professional: false, enterprise: true } },
];

const PLAN_ORDER: { id: PlanId; popular: boolean; Icon: LucideIcon }[] = [
  { id: "starter", popular: false, Icon: Store },
  { id: "professional", popular: true, Icon: Layers },
  { id: "enterprise", popular: false, Icon: Building2 },
];

function MatrixCell({ value, emphasis }: { value: CellValue; emphasis?: boolean }) {
  const { t } = useTranslation("site");
  if (value === false) {
    return (
      <span className="text-neutral-300 dark:text-neutral-600" aria-label={t("featuresPage.comparison.notIncluded")}>
        —
      </span>
    );
  }
  if (value === true) {
    return (
      <span
        className="mx-auto inline-flex size-6 items-center justify-center rounded-full bg-mkt text-white"
        aria-label={t("featuresPage.comparison.included")}
      >
        <Check className="size-3.5" strokeWidth={3} />
      </span>
    );
  }
  return (
    <span className={cn("text-sm font-semibold", emphasis ? "text-neutral-950 dark:text-foreground" : "text-neutral-700 dark:text-neutral-300")}>
      {t(`featuresPage.comparison.values.${value}`)}
    </span>
  );
}

export default function PlanComparison() {
  const { t } = useTranslation("site");

  return (
    <section className="relative overflow-hidden bg-white py-16 text-neutral-950 dark:bg-background dark:text-foreground sm:py-20">
      <div
        className="pointer-events-none absolute inset-x-0 top-0 h-72"
        style={{
          backgroundImage:
            "radial-gradient(ellipse 36% 80% at 0% 20%, var(--mkt-glow), transparent 70%), radial-gradient(ellipse 42% 90% at 100% 0%, var(--mkt-glow), transparent 68%)",
        }}
        aria-hidden
      />

      <div className="relative w-full px-6 sm:px-10 lg:px-16 xl:px-24">
        <div className="text-center">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-mkt-soft px-3.5 py-1.5 text-sm font-semibold text-mkt">
            <Layers className="size-3.5" />
            {t("featuresPage.comparison.badge")}
          </span>
          <h2 className="mt-4 text-4xl font-extrabold tracking-tight sm:text-5xl">
            {t("featuresPage.comparison.headlineBefore")}{" "}
            <span className="text-mkt">{t("featuresPage.comparison.headlineHighlight")}</span>
          </h2>
          <p className="mx-auto mt-3 max-w-2xl text-sm text-neutral-500 sm:text-base">
            {t("featuresPage.comparison.lead")}
          </p>
        </div>

        <div className="mt-10 overflow-x-auto rounded-[1.75rem] border border-neutral-200 bg-white shadow-[0_10px_40px_rgba(15,23,42,0.05)] dark:border-white/10 dark:bg-card dark:shadow-none">
          <table className="w-full min-w-[860px] border-collapse">
            <thead>
              <tr>
                <th className="w-[28%] px-6 py-6 text-left align-bottom">
                  <p className="text-xl font-extrabold text-neutral-950 dark:text-foreground">
                    {t("featuresPage.comparison.overviewTitle")}
                  </p>
                  <p className="mt-1 max-w-[14rem] text-sm font-normal leading-snug text-neutral-500">
                    {t("featuresPage.comparison.overviewText")}
                  </p>
                </th>
                {PLAN_ORDER.map(({ id, popular, Icon }) => (
                  <th key={id} className="px-3 py-5 align-bottom">
                    <div
                      className={cn(
                        "relative rounded-2xl border px-3 py-4 text-center",
                        popular
                          ? "border-mkt bg-white shadow-md shadow-mkt/20 dark:bg-card"
                          : "border-neutral-200 bg-white dark:border-white/10 dark:bg-background",
                      )}
                    >
                      {popular ? (
                        <span className="absolute -top-3 left-1/2 inline-flex -translate-x-1/2 items-center gap-1 rounded-full bg-mkt px-2.5 py-1 text-[11px] font-bold text-white">
                          <Crown className="size-3" />
                          {t("pricing.mostPopular")}
                        </span>
                      ) : null}
                      <span
                        className={cn(
                          "mx-auto mb-2 inline-flex size-9 items-center justify-center rounded-xl",
                          popular ? "bg-mkt text-white" : "bg-mkt-soft text-mkt",
                        )}
                      >
                        <Icon className="size-4" />
                      </span>
                      <p className="text-base font-extrabold text-neutral-950 dark:text-foreground">
                        {t(`featuresPage.plans.${id}.name`)}
                      </p>
                      <p className="mt-0.5 text-xs font-medium leading-snug text-neutral-500">
                        {t(`featuresPage.plans.${id}.tagline`)}
                      </p>
                    </div>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {COMPARISON_ROWS.map((row) => (
                <tr key={row.id} className="border-t border-neutral-100 dark:border-white/10">
                  <th scope="row" className="px-6 py-3.5 text-left">
                    <span className="inline-flex items-center gap-2.5 text-sm font-medium text-neutral-800 dark:text-neutral-200">
                      <row.Icon className="size-4 shrink-0 text-mkt" />
                      {t(`featuresPage.comparison.rows.${row.id}`)}
                    </span>
                  </th>
                  {PLAN_ORDER.map(({ id, popular }) => (
                    <td
                      key={id}
                      className="px-3 py-3.5 text-center"
                    >
                      <MatrixCell value={row.values[id]} emphasis={popular} />
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <p className="mt-5 text-center text-xs text-neutral-400">
          {t("featuresPage.comparison.footnote")}
        </p>
      </div>
    </section>
  );
}

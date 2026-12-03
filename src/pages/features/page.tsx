import { Link, useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { motion } from "motion/react";
import { ArrowRight, Play, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button.tsx";
import { cn } from "@/lib/utils.ts";
import { registerUrlWithFreeTrial } from "@/lib/free-trial.ts";
import CategoryNav from "./_components/category-nav.tsx";
import PlanComparison from "./_components/plan-comparison.tsx";

function PosHeroVisual() {
  return (
    <div className="relative w-full">
      <div className="absolute -inset-6 rounded-[2rem] bg-gradient-to-br from-brand/25 via-transparent to-brand-accent/20 blur-2xl" />
      <div className="relative overflow-hidden rounded-[1.4rem] border border-border bg-[#0b1224] shadow-2xl shadow-brand/20">
        <div className="flex items-center gap-1.5 border-b border-white/10 px-4 py-2.5">
          <span className="size-2.5 rounded-full bg-red-400/80" />
          <span className="size-2.5 rounded-full bg-amber-400/80" />
          <span className="size-2.5 rounded-full bg-emerald-400/80" />
          <span className="ml-3 text-[11px] font-medium text-white/50">Vyntex POS</span>
        </div>
        <div className="grid grid-cols-[0.9fr_1.1fr] gap-3 p-4">
          <div className="space-y-2">
            {["Pizza", "Burger", "Pasta", "Drinks"].map((label, i) => (
              <div
                key={label}
                className={cn(
                  "rounded-lg px-3 py-2 text-xs font-semibold",
                  i === 0
                    ? "bg-gradient-to-r from-brand to-brand-sky text-white"
                    : "bg-white/5 text-white/70",
                )}
              >
                {label}
              </div>
            ))}
          </div>
          <div className="space-y-2 rounded-xl bg-white/[0.04] p-3">
            <p className="text-[11px] font-semibold uppercase tracking-wide text-white/45">
              Current order
            </p>
            {[
              ["Margherita", "€9.50"],
              ["Cola", "€2.00"],
              ["Tiramisu", "€4.50"],
            ].map(([name, price]) => (
              <div key={name} className="flex items-center justify-between text-xs text-white/80">
                <span>{name}</span>
                <span className="font-semibold text-brand-accent">{price}</span>
              </div>
            ))}
            <div className="mt-3 flex items-center justify-between border-t border-white/10 pt-2 text-sm font-bold text-white">
              <span>Total</span>
              <span>€16.00</span>
            </div>
            <div className="mt-2 rounded-lg bg-gradient-to-r from-brand to-brand-sky py-2 text-center text-xs font-bold text-white">
              Pay
            </div>
          </div>
        </div>
      </div>
      <div className="absolute -bottom-4 -left-2 w-24 rounded-lg border border-border bg-card p-2 shadow-lg">
        <div className="h-16 rounded bg-muted/80 p-1.5 font-mono text-[8px] leading-tight text-muted-foreground">
          VYNTEX POS
          <br />
          ---------------
          <br />
          Margherita 9.50
          <br />
          Cola 2.00
          <br />
          TOTAL 16.00
        </div>
      </div>
    </div>
  );
}

export default function FeaturesPage() {
  const { t } = useTranslation("site");
  const navigate = useNavigate();

  return (
    <>
      {/* Hero */}
      <section className="relative overflow-hidden bg-background pt-28 pb-16 sm:pt-32 sm:pb-20">
        <div
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              "radial-gradient(ellipse at top left, var(--mkt-glow-strong), transparent 55%), radial-gradient(ellipse at bottom right, var(--mkt-glow), transparent 50%)",
          }}
        />
        <div className="relative grid w-full items-center gap-12 px-6 py-28 sm:px-10 lg:grid-cols-2 lg:gap-16 lg:px-16 lg:py-32 xl:px-24">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.55 }}
          >
            <span className="inline-flex items-center gap-2 rounded-full border border-brand/20 bg-brand/10 px-3 py-1 text-xs font-semibold uppercase tracking-wider text-primary">
              <Sparkles className="size-3.5" />
              {t("featuresPage.badge")}
            </span>
            <h1 className="mt-5 text-balance text-3xl font-bold tracking-tight text-foreground sm:text-4xl md:text-5xl">
              {t("featuresPage.heroTitleBefore")}{" "}
              <span className="bg-gradient-to-r from-brand to-brand-accent bg-clip-text text-transparent">
                {t("featuresPage.heroTitleHighlight")}
              </span>{" "}
              {t("featuresPage.heroTitleAfter")}{" "}
              <span className="bg-gradient-to-r from-brand to-brand-accent bg-clip-text text-transparent">
                {t("featuresPage.heroTitleRestaurants")}
              </span>
            </h1>
            <p className="mt-4 max-w-2xl text-base text-muted-foreground sm:text-lg">
              {t("featuresPage.heroSubtitle")}
            </p>
            <div className="mt-8 flex flex-wrap items-center gap-3">
              <Button
                size="lg"
                className="h-12 rounded-full bg-gradient-to-r from-brand to-brand-sky px-7 font-bold text-white shadow-lg shadow-brand/25"
                onClick={() => navigate(registerUrlWithFreeTrial())}
              >
                {t("featuresPage.ctaTrial")}
              </Button>
              <Button
                size="lg"
                variant="outline"
                className="h-12 rounded-full px-6 font-semibold"
                onClick={() => navigate("/product-demo")}
              >
                <Play className="size-4" />
                {t("featuresPage.ctaDemo")}
              </Button>
            </div>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, scale: 0.96 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.6, delay: 0.1 }}
            className="pb-6 lg:pb-0"
          >
            <PosHeroVisual />
          </motion.div>
        </div>
      </section>

      <CategoryNav />

      {/* Preserved plan comparison — separate from category browsing */}
      <PlanComparison />

      <section className="border-t border-border bg-background py-12">
        <div className="flex w-full flex-col items-start justify-between gap-4 px-6 sm:flex-row sm:items-center sm:px-10 lg:px-16 xl:px-24">
          <div>
            <h3 className="text-xl font-bold text-foreground">
              {t("featuresPage.comparisonTitle")}
            </h3>
            <p className="mt-1 text-sm text-muted-foreground">
              {t("featuresPage.comparisonSubtitle")}
            </p>
          </div>
          <Button asChild className="rounded-full font-semibold" size="lg">
            <Link to="/pricing">
              {t("featuresPage.comparisonCta")}
              <ArrowRight className="size-4" />
            </Link>
          </Button>
        </div>
      </section>
    </>
  );
}

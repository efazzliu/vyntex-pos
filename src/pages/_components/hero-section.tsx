import { useEffect, useState } from "react";
import { motion } from "motion/react";
import { Link } from "react-router-dom";
import { ArrowRight, Check, Play, Utensils } from "lucide-react";
import { useTranslation } from "react-i18next";
import { useTheme } from "next-themes";
import { Button } from "@/components/ui/button.tsx";
import { useMarketingPrimaryCtaHref } from "@/hooks/use-marketing-primary-cta-href.ts";
import { MARKETING_DEVICE_ART, useMarketingAppearance } from "@/lib/marketing-theme.ts";
import DemoVideoDialog from "./demo-video-dialog.tsx";

export default function HeroSection() {
  const { t } = useTranslation("site");
  const { resolvedTheme } = useTheme();
  const appearance = useMarketingAppearance();
  const primaryCtaHref = useMarketingPrimaryCtaHref();
  const [demoOpen, setDemoOpen] = useState(false);
  const [mounted, setMounted] = useState(false);
  const perks = ["perkFast", "perkSecure", "perkBuilt"] as const;

  useEffect(() => setMounted(true), []);

  const isDark = mounted && resolvedTheme === "dark";
  const heroSrc = MARKETING_DEVICE_ART[mounted ? appearance : "light"];

  return (
    <section className="relative overflow-hidden bg-white pb-12 pt-28 text-neutral-950 dark:bg-background dark:text-foreground sm:pb-16 sm:pt-32">
      <div
        className="pointer-events-none absolute -left-24 -top-16 h-72 w-[28rem] rounded-full"
        style={{ background: "radial-gradient(circle, var(--mkt-glow-strong), transparent 68%)" }}
        aria-hidden
      />

      <div className="relative grid w-full items-center gap-6 px-6 sm:px-10 md:grid-cols-2 md:gap-6 lg:px-16 xl:px-24">
        <motion.div
          initial={{ opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.55 }}
          className="relative z-10"
        >
          <span className="inline-flex items-center gap-2 rounded-full bg-mkt-soft px-3.5 py-1.5 text-sm font-semibold text-mkt">
            <Utensils className="size-3.5" />
            {t("home.hero.badge")}
          </span>

          <h1 className="mt-5 max-w-xl text-4xl font-extrabold leading-[1.05] tracking-tight sm:text-5xl lg:text-[3.35rem]">
            {t("home.hero.line1")}
            <br />
            {t("home.hero.line2")}{" "}
            <span className="text-mkt">{t("home.hero.highlight")}</span>
          </h1>

          <p className="mt-4 max-w-lg text-base leading-relaxed text-neutral-500 dark:text-neutral-400 sm:text-lg">
            {t("home.hero.subtitle")}
          </p>

          <div className="mt-7 flex flex-wrap items-center gap-3">
            <Button
              size="lg"
              asChild
              className="h-12 rounded-xl border-0 bg-mkt px-6 text-base font-semibold text-white shadow-lg hover:bg-mkt-hover"
            >
              <Link to={primaryCtaHref} className="inline-flex items-center">
                {t("home.hero.ctaPrimary")}
                <ArrowRight className="ml-1 size-4" />
              </Link>
            </Button>
            <Button
              size="lg"
              variant="outline"
              onClick={() => setDemoOpen(true)}
              className="h-12 rounded-xl border-neutral-200 bg-white px-5 text-base font-semibold text-neutral-900 shadow-sm hover:bg-neutral-50 dark:border-white/15 dark:bg-white/5 dark:text-foreground dark:hover:bg-white/10"
            >
              <span className="mr-1 inline-flex size-6 items-center justify-center rounded-full border border-neutral-300 dark:border-white/25">
                <Play className="size-3 fill-neutral-900 text-neutral-900 dark:fill-foreground dark:text-foreground" />
              </span>
              {t("home.hero.ctaDemo")}
            </Button>
          </div>

          <ul className="mt-6 flex flex-wrap gap-x-5 gap-y-2">
            {perks.map((key) => (
              <li
                key={key}
                className="inline-flex items-center gap-1.5 text-sm font-medium text-neutral-700 dark:text-neutral-300"
              >
                <Check className="size-4 text-mkt" strokeWidth={3} />
                {t(`home.hero.${key}`)}
              </li>
            ))}
          </ul>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, delay: 0.08 }}
          className="relative lg:-mr-8 xl:-mr-12"
        >
          <div
            aria-hidden
            className="pointer-events-none absolute bottom-[12%] left-1/2 h-36 w-[72%] -translate-x-1/2 rounded-full blur-3xl"
            style={{ background: "radial-gradient(circle, var(--mkt-glow-strong), transparent 70%)" }}
          />
          <img
            key={heroSrc}
            src={heroSrc}
            alt="VyntexPOS"
            width={1024}
            height={546}
            className="relative block h-auto w-full select-none"
            style={{
              filter: isDark
                ? "drop-shadow(0 28px 24px rgba(0,0,0,0.45))"
                : "drop-shadow(0 18px 16px rgba(15,23,42,0.12))",
            }}
            draggable={false}
          />
        </motion.div>
      </div>

      <DemoVideoDialog open={demoOpen} onOpenChange={setDemoOpen} />
    </section>
  );
}

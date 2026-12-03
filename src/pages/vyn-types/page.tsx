import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { motion } from "motion/react";
import {
  ArrowRight,
  BedDouble,
  Check,
  Coffee,
  Layers,
  Rocket,
  Sandwich,
  ShieldCheck,
  UtensilsCrossed,
  Wine,
  CakeSlice,
  Zap,
  type LucideIcon,
} from "lucide-react";

const TYPE_KEYS = [
  "restaurant",
  "cafe",
  "bar",
  "hotel",
  "fastFood",
  "bakery",
] as const;

const TYPE_ICONS: Record<(typeof TYPE_KEYS)[number], LucideIcon> = {
  restaurant: UtensilsCrossed,
  cafe: Coffee,
  bar: Wine,
  hotel: BedDouble,
  fastFood: Sandwich,
  bakery: CakeSlice,
};

/** Venue photography — Unsplash, cropped for card masks. */
const TYPE_IMAGES: Record<(typeof TYPE_KEYS)[number], string> = {
  restaurant:
    "https://images.unsplash.com/photo-1517248135467-4c7edcad34c4?w=900&h=700&fit=crop&q=80",
  cafe:
    "https://images.unsplash.com/photo-1495474472287-4d71bcdd2085?w=900&h=700&fit=crop&q=80",
  bar:
    "https://images.unsplash.com/photo-1514933651103-005eec06c04b?w=900&h=700&fit=crop&q=80",
  hotel:
    "https://images.unsplash.com/photo-1566073771259-6a8506099945?w=900&h=700&fit=crop&q=80",
  fastFood:
    "https://images.unsplash.com/photo-1552566626-52f8b828add9?w=900&h=700&fit=crop&q=80",
  bakery:
    "https://images.unsplash.com/photo-1509440159596-0249088772ff?w=900&h=700&fit=crop&q=80",
};

const HIGHLIGHT_KEYS = [
  { id: "flexible", icon: Zap },
  { id: "workflows", icon: Layers },
  { id: "setup", icon: Rocket },
  { id: "secure", icon: ShieldCheck },
] as const;

const PHOTO_CLIP_ID = "vyn-photo-clip";

function PhotoClipDefs() {
  return (
    <svg width="0" height="0" className="absolute" aria-hidden focusable="false">
      <defs>
        <clipPath id={PHOTO_CLIP_ID} clipPathUnits="objectBoundingBox">
          <path d="M0.39 0 Q0.32 0 0.2992 0.065 L0.0208 0.935 Q0 1 0.07 1 L0.93 1 Q1 1 1 0.935 L1 0.065 Q1 0 0.93 0 Z" />
        </clipPath>
      </defs>
    </svg>
  );
}

function VynTypeCard({
  typeKey,
  index,
}: {
  typeKey: (typeof TYPE_KEYS)[number];
  index: number;
}) {
  const { t } = useTranslation("site");
  const Icon = TYPE_ICONS[typeKey];
  const tags = t(`vynTypes.types.${typeKey}.tags`, { returnObjects: true }) as string[];

  return (
    <motion.article
      initial={{ opacity: 0, y: 22 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: "-40px" }}
      transition={{ delay: index * 0.06, duration: 0.45 }}
      className="group relative flex min-h-[250px] overflow-hidden rounded-[1.75rem] border border-neutral-200/70 bg-white shadow-[0_10px_40px_rgba(15,23,42,0.07)] dark:border-white/10 dark:bg-card dark:shadow-none sm:min-h-[290px]"
    >
      <div className="relative z-10 flex w-[60%] flex-col justify-between p-5 sm:p-7">
        <div>
          <span className="inline-flex size-14 items-center justify-center rounded-2xl bg-brand/10 text-brand sm:size-16">
            <Icon className="size-7 sm:size-8" strokeWidth={1.75} />
          </span>
          <h3 className="mt-4 text-xl font-bold tracking-tight text-neutral-950 dark:text-foreground sm:text-2xl">
            {t(`vynTypes.types.${typeKey}.name`)}
          </h3>
          <p className="mt-2 max-w-[16rem] text-sm leading-snug text-neutral-500 sm:text-base">
            {t(`vynTypes.types.${typeKey}.description`)}
          </p>
          <ul className="mt-4 flex w-max flex-nowrap gap-2 sm:gap-2.5">
            {Array.isArray(tags) &&
              tags.map((tag) => (
                <li
                  key={tag}
                  className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border border-neutral-200 bg-white px-3 py-1.5 text-xs font-medium text-neutral-900 shadow-[0_2px_10px_rgba(15,23,42,0.08)] dark:border-white/10 dark:bg-white/5 dark:text-foreground dark:shadow-none sm:px-4 sm:py-2 sm:text-sm"
                >
                  <Check className="size-3.5 text-brand" strokeWidth={2.75} />
                  {tag}
                </li>
              ))}
          </ul>
        </div>
        <div className="mt-5">
          <Link
            to="/pricing"
            aria-label={t(`vynTypes.types.${typeKey}.name`)}
            className="inline-flex h-11 w-14 items-center justify-center rounded-xl bg-gradient-to-br from-brand to-brand-hover text-white shadow-[0_6px_16px_var(--mkt-glow-strong)] transition-transform hover:scale-[1.04] sm:h-12 sm:w-16"
          >
            <ArrowRight className="size-5" />
          </Link>
        </div>
      </div>

      <div
        className="absolute bottom-3 right-3 top-3 w-[52%] overflow-hidden sm:bottom-4 sm:right-4 sm:top-4"
        style={{ clipPath: `url(#${PHOTO_CLIP_ID})` }}
      >
        <img
          src={TYPE_IMAGES[typeKey]}
          alt=""
          className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.04]"
          loading="lazy"
          decoding="async"
        />
      </div>
    </motion.article>
  );
}

export default function VynTypesPage() {
  const { t } = useTranslation("site");

  return (
    <div className="bg-white text-neutral-950 dark:bg-background dark:text-foreground">
      <PhotoClipDefs />
      {/* Hero */}
      <section className="relative overflow-hidden border-b border-neutral-100 pt-28 pb-12 dark:border-white/10 sm:pt-32 sm:pb-14">
        <div
          className="pointer-events-none absolute inset-0"
          style={{
            backgroundImage:
              "radial-gradient(circle at 85% 12%, color-mix(in srgb, var(--brand) 9%, transparent), transparent 42%), radial-gradient(circle at 10% 88%, color-mix(in srgb, var(--brand-accent) 8%, transparent), transparent 40%)",
          }}
          aria-hidden
        />
        <div className="relative mx-auto w-full max-w-3xl px-6 text-center sm:px-10">
          <motion.span
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            className="inline-flex items-center gap-1.5 rounded-full border border-brand/20 bg-brand/10 px-3.5 py-1.5 text-xs font-semibold tracking-wide text-brand"
          >
            <Layers className="size-3.5" />
            {t("vynTypes.badge")}
          </motion.span>
          <motion.h1
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.05 }}
            className="mt-5 text-balance text-3xl font-bold tracking-tight sm:text-4xl md:text-5xl"
          >
            {t("vynTypes.titleBefore")}{" "}
            <span className="bg-gradient-to-r from-brand to-brand-sky bg-clip-text text-transparent">
              {t("vynTypes.titleHighlight")}
            </span>
          </motion.h1>
          <motion.p
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.1 }}
            className="mx-auto mt-4 max-w-2xl text-base text-neutral-500 sm:text-lg"
          >
            {t("vynTypes.subtitle")}
          </motion.p>
        </div>
      </section>

      {/* Cards grid */}
      <section className="py-12 sm:py-16">
        <div className="grid w-full grid-cols-1 gap-5 px-6 sm:px-10 md:grid-cols-2 md:gap-6 lg:px-16 xl:px-24">
          {TYPE_KEYS.map((key, i) => (
            <VynTypeCard key={key} typeKey={key} index={i} />
          ))}
        </div>
      </section>

      {/* Bottom highlights */}
      <section className="pb-20 sm:pb-24">
        <div className="w-full px-6 sm:px-10 lg:px-16 xl:px-24">
          <div className="rounded-[1.75rem] border border-neutral-200/60 bg-gradient-to-b from-neutral-50 to-neutral-100/60 px-4 py-5 shadow-[0_6px_24px_rgba(15,23,42,0.04)] dark:border-white/10 dark:from-white/5 dark:to-white/[0.03] dark:shadow-none sm:px-6 sm:py-6 lg:px-4 lg:py-7">
            <ul className="grid grid-cols-1 gap-5 sm:grid-cols-2 sm:gap-y-6 lg:flex lg:items-center lg:gap-0">
              {HIGHLIGHT_KEYS.map(({ id, icon: Icon }, i) => (
                <li key={id} className="flex items-center lg:flex-1">
                  {i > 0 ? (
                    <span
                      className="mr-0 hidden h-12 w-px shrink-0 bg-neutral-300/70 dark:bg-white/15 lg:block"
                      aria-hidden
                    />
                  ) : null}
                  <div className="flex flex-1 items-center gap-3 px-2 lg:justify-center lg:px-3">
                    <span className="relative inline-flex size-10 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-brand/15 to-white text-brand shadow-[0_2px_10px_var(--mkt-glow)] dark:to-white/5 sm:size-11 lg:size-10">
                      <Icon className="size-[22px]" strokeWidth={1.6} />
                    </span>
                    <div className="min-w-0">
                      <p className="text-[15px] font-bold leading-tight text-neutral-950 dark:text-foreground">
                        {t(`vynTypes.highlights.${id}.title`)}
                      </p>
                      <p className="mt-1 text-[13px] leading-snug text-neutral-500">
                        {t(`vynTypes.highlights.${id}.description`)}
                      </p>
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>
    </div>
  );
}

import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { motion } from "motion/react";
import { useTranslation } from "react-i18next";
import {
  ArrowRight,
  Building2,
  Check,
  Headphones,
  Layers,
  Monitor,
  RefreshCw,
  Rocket,
  ShieldCheck,
  Smartphone,
  Store,
  Tag,
} from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils.ts";
import { useAuth } from "@/hooks/use-auth.ts";
import { TIER_ORDER, TIER_PRICES, type TierId } from "@/lib/tier-prices.ts";

const MOBILE_ADDON_MONTHLY = 29;
const MOBILE_ADDON_ANNUAL = 23;

type BillingMode = "monthly" | "annual";

/**
 * Online checkout (Paddle). Set to `true` when billing is finished and tested.
 * While `false`, pricing CTAs stay disabled and do not open checkout.
 */
const PRICING_CHECKOUT_ENABLED = false;

type PaddleCheckoutItem = {
  priceId: string;
  quantity: number;
};

type PaddleCheckoutOpenOptions = {
  items: PaddleCheckoutItem[];
  customData?: Record<string, string>;
  customer?: { email?: string };
};

type PaddleGlobal = {
  Initialize: (opts: { token: string }) => void;
  Checkout: {
    open: (opts: PaddleCheckoutOpenOptions) => void;
  };
  Environment?: {
    set: (value: "sandbox" | "production") => void;
  };
};

declare global {
  interface Window {
    Paddle?: PaddleGlobal;
  }
}

const PADDLE_CLIENT_TOKEN = (import.meta.env.VITE_PADDLE_CLIENT_TOKEN as string | undefined)?.trim();
const PADDLE_ENV = ((import.meta.env.VITE_PADDLE_ENV as string | undefined)?.trim().toLowerCase() ??
  "sandbox") as "sandbox" | "production";

const PLAN_PRICE_IDS: Record<TierId, Record<BillingMode, string>> = {
  starter: {
    monthly:
      (import.meta.env.VITE_PADDLE_STARTER_MONTHLY_PRICE_ID as string | undefined)?.trim() ??
      "pri_01kq2fkwssn5ebp7s8kva1cgjd",
    annual:
      (import.meta.env.VITE_PADDLE_STARTER_ANNUAL_PRICE_ID as string | undefined)?.trim() ??
      "pri_01kq2frfxg6txws0hnhg8sk3jw",
  },
  professional: {
    monthly:
      (import.meta.env.VITE_PADDLE_PROFESSIONAL_MONTHLY_PRICE_ID as string | undefined)?.trim() ??
      "pri_01kq2fxerj5j4f6f6bkqmcnngn",
    annual:
      (import.meta.env.VITE_PADDLE_PROFESSIONAL_ANNUAL_PRICE_ID as string | undefined)?.trim() ??
      "pri_01kq2g11wwqe2pv3js23bdvjyb",
  },
  enterprise: {
    monthly:
      (import.meta.env.VITE_PADDLE_ENTERPRISE_MONTHLY_PRICE_ID as string | undefined)?.trim() ??
      "pri_01kq2g6m4ty2sg9yfngb5y3psq",
    annual:
      (import.meta.env.VITE_PADDLE_ENTERPRISE_ANNUAL_PRICE_ID as string | undefined)?.trim() ??
      "pri_01kq2g9x0pr0z63z0xbfghj7y1",
  },
};

const PHONE_ADDON_PRICE_IDS: Record<BillingMode, string> = {
  monthly:
    (import.meta.env.VITE_PADDLE_PHONE_ADDON_MONTHLY_PRICE_ID as string | undefined)?.trim() ??
    "pri_01kq2gejn5q4z3f2hdexpkk4qa",
  annual:
    (import.meta.env.VITE_PADDLE_PHONE_ADDON_ANNUAL_PRICE_ID as string | undefined)?.trim() ??
    "pri_01kq2gg94jx3ayscfqk1gsfqar",
};

let paddleScriptPromise: Promise<void> | null = null;
let paddleInitialized = false;

async function ensurePaddleLoaded() {
  if (typeof window === "undefined") return;
  if (window.Paddle) return;
  if (!paddleScriptPromise) {
    paddleScriptPromise = new Promise<void>((resolve, reject) => {
      const existing = document.querySelector(
        'script[data-paddle-script="true"]',
      ) as HTMLScriptElement | null;
      if (existing) {
        existing.addEventListener("load", () => resolve(), { once: true });
        existing.addEventListener("error", () => reject(new Error("Failed to load Paddle SDK")), {
          once: true,
        });
        return;
      }

      const script = document.createElement("script");
      script.src = "https://cdn.paddle.com/paddle/v2/paddle.js";
      script.async = true;
      script.dataset.paddleScript = "true";
      script.onload = () => resolve();
      script.onerror = () => reject(new Error("Failed to load Paddle SDK"));
      document.head.appendChild(script);
    });
  }
  return paddleScriptPromise;
}

async function openPaddleCheckout(
  items: PaddleCheckoutItem[],
  opts?: { customData?: Record<string, string>; customerEmail?: string },
) {
  if (!PADDLE_CLIENT_TOKEN) {
    throw new Error("Missing VITE_PADDLE_CLIENT_TOKEN.");
  }
  await ensurePaddleLoaded();
  const paddle = window.Paddle;
  if (!paddle) {
    throw new Error("Paddle SDK is unavailable.");
  }
  if (!paddleInitialized) {
    if (PADDLE_ENV === "sandbox" && paddle.Environment?.set) {
      paddle.Environment.set("sandbox");
    }
    paddle.Initialize({ token: PADDLE_CLIENT_TOKEN });
    paddleInitialized = true;
  }
  paddle.Checkout.open({
    items,
    ...(opts?.customData ? { customData: opts.customData } : {}),
    ...(opts?.customerEmail ? { customer: { email: opts.customerEmail } } : {}),
  });
}

function tierFeaturesList(t: (key: string, opts?: object) => unknown, id: TierId): string[] {
  const raw = t(`pricing.tiers.${id}.features`, { returnObjects: true });
  return Array.isArray(raw) ? (raw as string[]) : [];
}

export default function PricingPage() {
  const { t } = useTranslation("site");
  const [isAnnual, setIsAnnual] = useState(false);
  const [mobileAddon, setMobileAddon] = useState(false);
  const { signinRedirect, user } = useAuth();

  const addonPrice = isAnnual ? MOBILE_ADDON_ANNUAL : MOBILE_ADDON_MONTHLY;

  const tierData = useMemo(
    () =>
      TIER_ORDER.map((id) => ({
        id,
        name: t(`pricing.tiers.${id}.name`),
        description: t(`pricing.tiers.${id}.description`),
        features: tierFeaturesList(t, id),
      })),
    [t],
  );

  const handleCheckout = async (tierId: TierId) => {
    const mode: BillingMode = isAnnual ? "annual" : "monthly";
    const primaryPriceId = PLAN_PRICE_IDS[tierId][mode];
    const addonPriceId = PHONE_ADDON_PRICE_IDS[mode];

    if (!primaryPriceId) {
      toast.error("This plan is not configured yet.");
      return;
    }

    const items: PaddleCheckoutItem[] = [{ priceId: primaryPriceId, quantity: 1 }];
    if (mobileAddon && addonPriceId) {
      items.push({ priceId: addonPriceId, quantity: 1 });
    }

    try {
      await openPaddleCheckout(items, {
        customerEmail: user?.email ?? undefined,
        customData: {
          plan: tierId,
          billing_cycle: mode,
        },
      });
    } catch {
      toast.error("Checkout is not ready yet. Please sign in and continue from billing.");
      await signinRedirect();
    }
  };

  const highlights = [
    { id: "core", Icon: Monitor },
    { id: "updates", Icon: RefreshCw },
    { id: "support", Icon: Headphones },
    { id: "secure", Icon: ShieldCheck },
  ] as const;

  const tierIcons = {
    starter: Store,
    professional: Layers,
    enterprise: Building2,
  } as const;

  return (
    <div className="relative overflow-hidden bg-white pb-20 text-neutral-950 dark:bg-background dark:text-foreground">
      <div
        className="pointer-events-none absolute inset-x-0 top-0 h-[28rem]"
        style={{
          backgroundImage:
            "radial-gradient(ellipse 42% 70% at 0% 0%, var(--mkt-glow), transparent 70%), radial-gradient(ellipse 42% 70% at 100% 0%, var(--mkt-glow), transparent 70%)",
        }}
        aria-hidden
      />

      <section className="relative px-4 pb-8 pt-28 sm:px-6 sm:pt-32">
        <div className="mx-auto max-w-6xl text-center">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-mkt-soft px-3.5 py-1.5 text-sm font-semibold text-mkt">
            <Tag className="size-3.5" />
            {t("pricing.badge")}
          </span>
          <h1 className="mt-4 text-4xl font-extrabold tracking-tight text-neutral-950 dark:text-foreground sm:text-5xl">
            {t("pricing.titleBefore")}{" "}
            <span className="text-mkt">{t("pricing.titleHighlight")}</span>
          </h1>
          <p className="mx-auto mt-3 max-w-2xl text-sm text-neutral-500 sm:text-base">
            {t("pricing.subtitle")}
          </p>

          <ul className="mx-auto mt-8 flex max-w-4xl flex-col items-center justify-center gap-4 sm:flex-row sm:gap-0">
            {highlights.map(({ id, Icon }, index) => (
              <li key={id} className="flex items-center sm:flex-1 sm:justify-center">
                {index > 0 ? (
                  <span className="mr-0 hidden h-8 w-px bg-neutral-200 dark:bg-white/15 sm:block" aria-hidden />
                ) : null}
                <span className="inline-flex items-center gap-2 px-4 text-sm font-medium text-neutral-700 dark:text-neutral-300">
                  <Icon className="size-4 text-mkt" />
                  {t(`pricing.highlights.${id}`)}
                </span>
              </li>
            ))}
          </ul>

          <div className="mt-8 inline-flex items-center rounded-full bg-neutral-100 p-1 dark:bg-white/10">
            <button
              type="button"
              onClick={() => setIsAnnual(false)}
              className={cn(
                "rounded-full px-5 py-2 text-sm font-semibold transition-colors",
                !isAnnual ? "bg-mkt text-white shadow-sm" : "text-neutral-600 dark:text-neutral-300",
              )}
            >
              {t("pricing.monthly")}
            </button>
            <button
              type="button"
              onClick={() => setIsAnnual(true)}
              className={cn(
                "rounded-full px-5 py-2 text-sm font-semibold transition-colors",
                isAnnual ? "bg-mkt text-white shadow-sm" : "text-neutral-600 dark:text-neutral-300",
              )}
            >
              {t("pricing.annual")}
            </button>
            <span className="px-3 text-xs font-bold text-mkt">{t("pricing.save")}</span>
          </div>

          <button
            type="button"
            onClick={() => setMobileAddon((on) => !on)}
            className={cn(
              "mx-auto mt-4 flex items-center gap-3 rounded-full border px-4 py-2 text-sm",
              mobileAddon
                ? "border-mkt/30 bg-mkt-soft text-mkt-hover"
                : "border-neutral-200 bg-white text-neutral-600 dark:border-white/15 dark:bg-card dark:text-neutral-300",
            )}
          >
            <Smartphone className="size-4" />
            <span className="font-medium">{t("pricing.mobileAddon")}</span>
            <span className="font-semibold">+${addonPrice}{t("pricing.perMonth")}</span>
          </button>

          {!PRICING_CHECKOUT_ENABLED ? (
            <p
              role="status"
              className="mx-auto mt-4 max-w-2xl text-xs text-neutral-400"
            >
              {t("pricing.checkoutPausedNotice")}
            </p>
          ) : null}

          <div className="mt-8 grid grid-cols-1 items-stretch gap-5 text-left md:grid-cols-3">
            {tierData.map((tier, idx) => {
              const isPro = tier.id === "professional";
              const isEnterprise = tier.id === "enterprise";
              const Icon = tierIcons[tier.id];
              const prices = TIER_PRICES[tier.id];
              const basePrice = isAnnual ? prices.annual : prices.monthly;

              return (
                <motion.article
                  key={tier.id}
                  initial={{ opacity: 0, y: 18 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true }}
                  transition={{ delay: idx * 0.06, duration: 0.4 }}
                  className={cn(
                    "relative flex h-full flex-col rounded-[1.6rem] border bg-white p-6 shadow-[0_8px_30px_rgba(15,23,42,0.04)] dark:shadow-none",
                    isPro
                      ? "border-mkt bg-mkt-soft/40 shadow-lg shadow-mkt/20 dark:bg-mkt-soft md:-mt-2 md:mb-[-0.5rem]"
                      : "border-neutral-200 dark:border-white/10 dark:bg-card",
                  )}
                >
                  {isPro ? (
                    <span className="absolute -top-3 right-5 inline-flex items-center gap-1 rounded-full bg-mkt px-2.5 py-1 text-[11px] font-bold text-white">
                      {t("pricing.mostPopular")}
                    </span>
                  ) : null}

                  <div className="flex items-start gap-3">
                    <span
                      className={cn(
                        "inline-flex size-11 shrink-0 items-center justify-center rounded-xl",
                        isPro ? "bg-mkt text-white" : "bg-mkt-soft text-mkt",
                      )}
                    >
                      <Icon className="size-5" />
                    </span>
                    <div>
                      <h2 className="text-lg font-extrabold text-neutral-950 dark:text-foreground">{tier.name}</h2>
                      <p className="mt-0.5 text-sm leading-snug text-neutral-500">
                        {t(`pricing.cardLines.${tier.id}`)}
                      </p>
                    </div>
                  </div>

                  <p className="mt-5 flex items-end gap-1">
                    <span className="text-5xl font-extrabold tracking-tight text-neutral-950 dark:text-foreground">
                      ${basePrice}
                    </span>
                    <span className="mb-1.5 text-sm text-neutral-400">{t("pricing.perMonth")}</span>
                  </p>
                  {isAnnual ? (
                    <p className="mt-1 text-xs text-neutral-400">{t("pricing.billedAnnually")}</p>
                  ) : (
                    <p className="mt-1 text-xs text-transparent" aria-hidden>
                      .
                    </p>
                  )}
                  {mobileAddon ? (
                    <p className="mt-1 text-xs font-semibold text-mkt">
                      +${addonPrice} {t("pricing.mobileFeature")}
                    </p>
                  ) : null}

                  <ul className="mt-5 flex-1 space-y-2.5">
                    {tier.features.map((feature) => (
                      <li key={feature} className="flex items-start gap-2.5 text-sm text-neutral-700 dark:text-neutral-300">
                        <span className="mt-0.5 inline-flex size-4 shrink-0 items-center justify-center rounded-full bg-mkt text-white">
                          <Check className="size-2.5" strokeWidth={3} />
                        </span>
                        <span>{feature}</span>
                      </li>
                    ))}
                  </ul>

                  {isEnterprise ? (
                    <Link
                      to="/contact"
                      className="mt-6 inline-flex h-11 w-full items-center justify-center rounded-xl border border-neutral-200 bg-white text-sm font-semibold text-neutral-800 transition-colors hover:border-mkt/30 hover:text-mkt dark:border-white/15 dark:bg-background dark:text-foreground"
                    >
                      {t("pricing.contactSales")}
                    </Link>
                  ) : (
                    <button
                      type="button"
                      disabled={!PRICING_CHECKOUT_ENABLED}
                      title={
                        PRICING_CHECKOUT_ENABLED ? undefined : t("pricing.checkoutDisabledHint")
                      }
                      onClick={() => void handleCheckout(tier.id)}
                      className={cn(
                        "mt-6 inline-flex h-11 w-full items-center justify-center gap-1 rounded-xl text-sm font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-60",
                        isPro
                          ? "bg-mkt text-white shadow-md shadow-mkt/25 hover:bg-mkt-hover"
                          : "border border-neutral-200 bg-white text-neutral-800 hover:border-mkt/30 hover:text-mkt dark:border-white/15 dark:bg-background dark:text-foreground",
                      )}
                    >
                      {t("pricing.getStarted")}
                      {isPro ? <ArrowRight className="size-4" /> : null}
                    </button>
                  )}
                </motion.article>
              );
            })}
          </div>

          <div className="mt-8 flex flex-col items-start justify-between gap-4 rounded-2xl border border-neutral-200 bg-white px-5 py-4 text-left shadow-[0_8px_30px_rgba(15,23,42,0.04)] dark:border-white/10 dark:bg-card dark:shadow-none sm:flex-row sm:items-center">
            <div className="flex items-center gap-3">
              <span className="inline-flex size-11 shrink-0 items-center justify-center rounded-xl bg-mkt-soft text-mkt">
                <Rocket className="size-5" />
              </span>
              <div>
                <p className="font-extrabold text-neutral-950 dark:text-foreground">{t("pricing.custom.title")}</p>
                <p className="text-sm text-neutral-500">{t("pricing.custom.text")}</p>
              </div>
            </div>
            <Link
              to="/contact"
              className="inline-flex h-10 shrink-0 items-center gap-1 rounded-full border border-mkt/30 px-4 text-sm font-semibold text-mkt transition-colors hover:bg-mkt-soft"
            >
              {t("pricing.custom.cta")}
              <ArrowRight className="size-4" />
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}

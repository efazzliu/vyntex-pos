export const TIER_ORDER = ["starter", "professional", "enterprise"] as const;
export type TierId = (typeof TIER_ORDER)[number];

/** Display prices (USD/mo). Keep in sync with the pricing page. */
export const TIER_PRICES: Record<TierId, { monthly: number; annual: number }> = {
  starter: { monthly: 49, annual: 39 },
  professional: { monthly: 99, annual: 79 },
  enterprise: { monthly: 189, annual: 151 },
};

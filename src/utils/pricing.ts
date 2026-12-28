/**
 * Shared Pricing, VIP Reseller Tiers & Refund Engine
 * Used across both frontend UI and server-side calculations.
 */

export type ResellerTierId = 'standard' | 'silver' | 'gold' | 'platinum' | 'diamond';

export interface ResellerTierDefinition {
  id: ResellerTierId;
  labelEn: string;
  labelBn: string;
  minSpentBdt: number;
  discountPercent: number;
  badgeColor: string;
}

export const RESELLER_TIERS: ResellerTierDefinition[] = [
  { id: 'standard', labelEn: 'Standard', labelBn: 'স্ট্যান্ডার্ড', minSpentBdt: 0, discountPercent: 0, badgeColor: 'slate' },
  { id: 'silver', labelEn: 'Silver Reseller', labelBn: 'সিলভার রিসেলার', minSpentBdt: 5000, discountPercent: 3, badgeColor: 'zinc' },
  { id: 'gold', labelEn: 'Gold Reseller', labelBn: 'গোল্ড রিসেলার', minSpentBdt: 20000, discountPercent: 6, badgeColor: 'amber' },
  { id: 'platinum', labelEn: 'Platinum VIP', labelBn: 'প্লাটিনাম ভিআইপি', minSpentBdt: 50000, discountPercent: 10, badgeColor: 'cyan' },
  { id: 'diamond', labelEn: 'Diamond Partner', labelBn: 'ডায়মন্ড পার্টনার', minSpentBdt: 150000, discountPercent: 15, badgeColor: 'indigo' },
];

export function resolveResellerTier(totalSpentBdt: number = 0, explicitTier?: ResellerTierId): ResellerTierDefinition {
  if (explicitTier) {
    const matched = RESELLER_TIERS.find((t) => t.id === explicitTier);
    if (matched) return matched;
  }
  const spent = Math.max(0, Number(totalSpentBdt) || 0);
  let active = RESELLER_TIERS[0];
  for (const tier of RESELLER_TIERS) {
    if (spent >= tier.minSpentBdt) {
      active = tier;
    }
  }
  return active;
}

export function getNextResellerTier(totalSpentBdt: number = 0): {
  nextTier: ResellerTierDefinition | null;
  remainingBdt: number;
  progressPercent: number;
} {
  const spent = Math.max(0, Number(totalSpentBdt) || 0);
  const current = resolveResellerTier(spent);
  const idx = RESELLER_TIERS.findIndex((t) => t.id === current.id);
  const nextTier = idx >= 0 && idx < RESELLER_TIERS.length - 1 ? RESELLER_TIERS[idx + 1] : null;

  if (!nextTier) {
    return { nextTier: null, remainingBdt: 0, progressPercent: 100 };
  }

  const span = Math.max(1, nextTier.minSpentBdt - current.minSpentBdt);
  const progress = Math.min(100, Math.max(0, Math.round(((spent - current.minSpentBdt) / span) * 100)));
  return {
    nextTier,
    remainingBdt: Math.max(0, Number((nextTier.minSpentBdt - spent).toFixed(2))),
    progressPercent: progress,
  };
}

export function calculateMarkedUpBdtRate(
  rawRate: number,
  currency: string = 'USD',
  usdToBdtRate: number = 122,
  profitMarginPercent: number = 20,
  fixedMarkupBdt: number = 0,
  priceRounding: 'none' | 'nearest_int' | 'ceil' = 'none'
): number {
  const safeRaw = Math.max(0, Number(rawRate) || 0);
  const exchangeMultiplier = currency.toUpperCase() === 'USD' ? Math.max(1, Number(usdToBdtRate || 122)) : 1;
  const marginMultiplier = 1 + Math.max(0, Number(profitMarginPercent || 0)) / 100;
  let bdtRate = safeRaw * exchangeMultiplier * marginMultiplier + Number(fixedMarkupBdt || 0);
  bdtRate = Math.max(0.5, bdtRate);

  if (priceRounding === 'nearest_int') {
    return Math.max(1, Math.round(bdtRate));
  }
  if (priceRounding === 'ceil') {
    return Math.max(1, Math.ceil(bdtRate));
  }
  return Number(bdtRate.toFixed(2));
}

export function calculateEffectiveServiceRate(params: {
  baseRatePer1k: number;
  serviceId: string;
  totalSpentBdt?: number;
  explicitTier?: ResellerTierId;
  customRates?: Record<string, number>;
}): {
  effectiveRatePer1k: number;
  discountPercent: number;
  appliedCustomRate: boolean;
  tier: ResellerTierDefinition;
} {
  const base = Math.max(0, Number(params.baseRatePer1k) || 0);
  const tier = resolveResellerTier(params.totalSpentBdt, params.explicitTier);
  const customRate = params.customRates?.[params.serviceId];

  if (typeof customRate === 'number' && Number.isFinite(customRate) && customRate > 0) {
    const discountPercent = base > 0 ? Math.max(0, Number((((base - customRate) / base) * 100).toFixed(2))) : 0;
    return {
      effectiveRatePer1k: Number(customRate.toFixed(2)),
      discountPercent,
      appliedCustomRate: true,
      tier,
    };
  }

  const discounted = base * (1 - tier.discountPercent / 100);
  return {
    effectiveRatePer1k: Number(Math.max(0.01, discounted).toFixed(2)),
    discountPercent: tier.discountPercent,
    appliedCustomRate: false,
    tier,
  };
}

export function calculateOrderCharge(ratePer1k: number, quantity: number, runs: number = 1): number {
  const safeRate = Math.max(0, Number(ratePer1k) || 0);
  const safeQty = Math.max(0, Math.floor(Number(quantity) || 0));
  const safeRuns = Math.max(1, Math.floor(Number(runs) || 1));
  if (safeRate <= 0 || safeQty <= 0) return 0;
  return Number(((safeRate * safeQty * safeRuns) / 1000).toFixed(2));
}

export function calculateOrderRefundAmount(params: {
  status: string;
  originalCharge: number;
  quantity: number;
  remains?: number;
}): number {
  const charge = Math.max(0, Number(params.originalCharge) || 0);
  const qty = Math.max(0, Number(params.quantity) || 0);
  const status = String(params.status || '').toLowerCase();

  if (charge <= 0 || qty <= 0) return 0;
  if (status === 'canceled' || status === 'cancelled' || status === 'refunded') {
    return Number(charge.toFixed(2));
  }
  if (status === 'partial') {
    const remains = Math.min(qty, Math.max(0, Number(params.remains) || 0));
    if (remains <= 0) return 0;
    return Number(((charge * remains) / qty).toFixed(2));
  }
  return 0;
}

import { describe, it, expect } from 'vitest';
import {
  resolveResellerTier,
  getNextResellerTier,
  calculateMarkedUpBdtRate,
  calculateEffectiveServiceRate,
  calculateOrderCharge,
  calculateOrderRefundAmount,
} from '../src/utils/pricing';

describe('Pricing Engine & VIP Reseller Tiers', () => {
  it('resolves VIP tiers accurately from totalSpent', () => {
    expect(resolveResellerTier(0).id).toBe('standard');
    expect(resolveResellerTier(5000).id).toBe('silver');
    expect(resolveResellerTier(25000).id).toBe('gold');
    expect(resolveResellerTier(50000).id).toBe('platinum');
    expect(resolveResellerTier(200000).id).toBe('diamond');
    expect(resolveResellerTier(0, 'gold').id).toBe('gold');
  });

  it('calculates progress toward the next tier', () => {
    const next = getNextResellerTier(2500);
    expect(next.nextTier?.id).toBe('silver');
    expect(next.remainingBdt).toBe(2500);
    expect(next.progressPercent).toBe(50);

    const maxed = getNextResellerTier(500000);
    expect(maxed.nextTier).toBeNull();
    expect(maxed.progressPercent).toBe(100);
  });

  it('calculates marked-up BDT rates with rounding modes', () => {
    expect(calculateMarkedUpBdtRate(1, 'USD', 122, 20, 0, 'none')).toBe(146.4);
    expect(calculateMarkedUpBdtRate(1, 'USD', 122, 20, 0, 'nearest_int')).toBe(146);
    expect(calculateMarkedUpBdtRate(1, 'USD', 122, 20, 0, 'ceil')).toBe(147);
    expect(calculateMarkedUpBdtRate(100, 'BDT', 122, 10, 5, 'none')).toBe(115);
  });

  it('prioritizes custom user rates over VIP tier discounts', () => {
    const tierDiscounted = calculateEffectiveServiceRate({
      baseRatePer1k: 100,
      serviceId: 'srv-1',
      totalSpentBdt: 50000, // platinum 10%
    });
    expect(tierDiscounted.effectiveRatePer1k).toBe(90);
    expect(tierDiscounted.appliedCustomRate).toBe(false);

    const custom = calculateEffectiveServiceRate({
      baseRatePer1k: 100,
      serviceId: 'srv-1',
      totalSpentBdt: 50000,
      customRates: { 'srv-1': 75 },
    });
    expect(custom.effectiveRatePer1k).toBe(75);
    expect(custom.discountPercent).toBe(25);
    expect(custom.appliedCustomRate).toBe(true);
  });

  it('computes order charge and partial/cancel refunds accurately', () => {
    expect(calculateOrderCharge(120, 500, 1)).toBe(60);
    expect(calculateOrderCharge(120, 500, 3)).toBe(180);

    expect(calculateOrderRefundAmount({ status: 'canceled', originalCharge: 100, quantity: 1000 })).toBe(100);
    expect(calculateOrderRefundAmount({ status: 'partial', originalCharge: 100, quantity: 1000, remains: 250 })).toBe(25);
    expect(calculateOrderRefundAmount({ status: 'partial', originalCharge: 100, quantity: 1000, remains: 5000 })).toBe(100);
    expect(calculateOrderRefundAmount({ status: 'completed', originalCharge: 100, quantity: 1000, remains: 0 })).toBe(0);
  });
});

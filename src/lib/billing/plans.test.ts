import { describe, expect, it } from 'vitest';

import { ANNUAL_UNLOCKS, PLANS, dollars, isCadence, isPlanId, newInvoiceRef, planById, priceFor } from './plans';

describe('plans', () => {
  it('prices annual at ten months of monthly', () => {
    for (const plan of PLANS) {
      expect(plan.annualCents).toBe(plan.monthlyCents * 10);
      expect(priceFor(plan, 'monthly')).toBe(plan.monthlyCents);
      expect(priceFor(plan, 'annual')).toBe(plan.annualCents);
    }
  });

  it('recognises plan and cadence identifiers', () => {
    expect(isPlanId('core')).toBe(true);
    expect(isPlanId('enterprise')).toBe(false);
    expect(isCadence('annual')).toBe(true);
    expect(isCadence('weekly')).toBe(false);
    expect(planById('growth')?.name).toBe('Growth');
  });

  it('keeps the annual unlocks annual', () => {
    expect(ANNUAL_UNLOCKS).toContain('12-month historical back-audit');
    expect(dollars(299_000)).toBe('$2,990');
  });

  it('mints a quotable invoice reference', () => {
    expect(newInvoiceRef(new Date('2026-12-13T00:00:00Z'))).toMatch(/^MG-2026-[ACDEFGHJKLMNPQRTUVWXY34679]{4}$/);
  });
});

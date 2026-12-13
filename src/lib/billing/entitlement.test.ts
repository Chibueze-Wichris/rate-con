import { describe, expect, it } from 'vitest';

import type { Subscription } from '@/lib/auth/store';

import { activeSubscription, currentSubscription, daysRemaining, hasAccess, periodEndFrom } from './entitlement';

const now = new Date('2026-12-13T12:00:00Z');

function subscription(overrides: Partial<Subscription> = {}): Subscription {
  return {
    id: 'sub-1',
    userId: 'user-1',
    plan: 'core',
    cadence: 'monthly',
    status: 'active',
    amountCents: 29_900,
    invoiceRef: 'MG-2026-AAAA',
    createdAt: new Date('2026-12-01T00:00:00Z'),
    activatedAt: new Date('2026-12-01T00:00:00Z'),
    currentPeriodEnd: new Date('2027-01-01T00:00:00Z'),
    canceledAt: null,
    ...overrides,
  };
}

describe('entitlement', () => {
  it('grants access only to an active, unexpired invoice', () => {
    expect(hasAccess(subscription(), now)).toBe(true);
    expect(hasAccess(subscription({ status: 'pending_payment', currentPeriodEnd: null }), now)).toBe(false);
    expect(hasAccess(subscription({ currentPeriodEnd: new Date('2026-12-01T00:00:00Z') }), now)).toBe(false);
    expect(hasAccess(null, now)).toBe(false);
  });

  it('picks the live subscription, else the newest', () => {
    const expired = subscription({ id: 'old', status: 'canceled' });
    const live = subscription({ id: 'live' });
    expect(activeSubscription([expired, live], now)?.id).toBe('live');
    expect(currentSubscription([expired])?.id).toBe('old');
    expect(currentSubscription([])).toBeNull();
  });

  it('counts days remaining and sets period ends from the cadence', () => {
    expect(daysRemaining(subscription(), now)).toBe(19);
    expect(periodEndFrom(now, 30).getTime() - now.getTime()).toBe(30 * 86_400_000);
    expect(periodEndFrom(now, 365).getTime() - now.getTime()).toBe(365 * 86_400_000);
  });
});

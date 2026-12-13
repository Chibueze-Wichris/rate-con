import type { Subscription } from '@/lib/auth/store';

export const BILLING_PERIOD_DAYS = 30;

/**
 * One rule, in one place: access is a paid invoice that has not run out.
 * A pending invoice buys nothing; an expired one buys nothing either.
 */
export function hasAccess(subscription: Subscription | null | undefined, now: Date = new Date()): boolean {
  if (!subscription) return false;
  if (subscription.status !== 'active') return false;
  if (!subscription.currentPeriodEnd) return false;
  return subscription.currentPeriodEnd.getTime() > now.getTime();
}

export function activeSubscription(
  subscriptions: readonly Subscription[],
  now: Date = new Date(),
): Subscription | null {
  return subscriptions.find((subscription) => hasAccess(subscription, now)) ?? null;
}

/** The one the account page should talk about: live if any, else newest. */
export function currentSubscription(subscriptions: readonly Subscription[]): Subscription | null {
  return activeSubscription(subscriptions) ?? subscriptions[0] ?? null;
}

export function daysRemaining(subscription: Subscription, now: Date = new Date()): number {
  if (!subscription.currentPeriodEnd) return 0;
  return Math.max(0, Math.ceil((subscription.currentPeriodEnd.getTime() - now.getTime()) / 86_400_000));
}

export function periodEndFrom(start: Date, days: number = BILLING_PERIOD_DAYS): Date {
  return new Date(start.getTime() + days * 86_400_000);
}

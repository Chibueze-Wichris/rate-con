import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { cache } from 'react';

import { activeSubscription } from '@/lib/billing/entitlement';

import { SESSION_COOKIE, hashSessionToken } from './session';
import { getStore, type Subscription, type User } from './store';

export type Viewer = {
  user: User;
  subscription: Subscription | null;
  subscriptions: readonly Subscription[];
  access: boolean;
};

/**
 * Resolve the cookie to a user once per request. `cache` keeps the session
 * lookup from running again for every component on the page.
 */
export const getViewer = cache(async (): Promise<Viewer | null> => {
  const store = await getStore();
  const jar = await cookies();
  const token = jar.get(SESSION_COOKIE)?.value;
  if (!token) return null;

  const user = await store.findUserBySession(hashSessionToken(token));
  if (!user) return null;

  const subscriptions = await store.listSubscriptions(user.id);
  const subscription = activeSubscription(subscriptions);

  return { user, subscription, subscriptions, access: subscription !== null };
});

export async function requireViewer(next: string): Promise<Viewer> {
  const viewer = await getViewer();
  if (!viewer) redirect(`/login?next=${encodeURIComponent(next)}`);
  return viewer;
}

/** Paid accounts only. No free tier: unpaid means the pricing page. */
export async function requireAccess(next: string): Promise<Viewer> {
  const viewer = await requireViewer(next);
  if (!viewer.access) redirect(`/pricing?locked=${encodeURIComponent(next)}`);
  return viewer;
}

export function isAdmin(user: User | null | undefined): boolean {
  if (!user) return false;
  if (user.role === 'admin') return true;
  const allowlist = (process.env.ADMIN_EMAILS ?? '')
    .split(',')
    .map((entry) => entry.trim().toLowerCase())
    .filter(Boolean);
  return allowlist.includes(user.email.toLowerCase());
}

export function safeNext(value: string | string[] | undefined, fallback = '/audit'): string {
  const raw = Array.isArray(value) ? value[0] : value;
  if (!raw) return fallback;
  if (!raw.startsWith('/') || raw.startsWith('//')) return fallback;
  return raw;
}

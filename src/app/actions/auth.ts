'use server';

import { cookies, headers } from 'next/headers';
import { redirect } from 'next/navigation';

import { safeNext } from '@/lib/auth/guards';
import { MIN_PASSWORD_LENGTH, burnPasswordCheck, hashPassword, verifyPassword } from '@/lib/auth/password';
import {
  SESSION_COOKIE,
  SESSION_TTL_MS,
  hashSessionToken,
  newSessionToken,
  sessionCookieOptions,
} from '@/lib/auth/session';
import { databaseUrl, getStore } from '@/lib/auth/store';
import { throttleCheck, throttleClear, throttleFail } from '@/lib/auth/throttle';

export type AuthState = { error: string } | null;

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

/**
 * Accounts that cannot persist are worse than no accounts: this build refuses
 * to create one instead of quietly losing it on the next deploy.
 */
const NO_DATABASE =
  'Postgres is not configured (DATABASE_URL). This build will not create an account it cannot keep — see /setup.';

function text(formData: FormData, key: string, max = 160): string {
  const value = formData.get(key);
  return typeof value === 'string' ? value.trim().slice(0, max) : '';
}

async function clientKey(email: string): Promise<string> {
  const headerBag = await headers();
  const forwarded = headerBag.get('x-forwarded-for')?.split(',')[0]?.trim();
  const ip = forwarded || headerBag.get('x-real-ip') || 'unknown';
  return `${ip}:${email}`;
}

async function startSession(userId: string): Promise<void> {
  const store = await getStore();
  const headerBag = await headers();
  const token = newSessionToken();
  const expiresAt = new Date(Date.now() + SESSION_TTL_MS);

  await store.createSession({
    userId,
    tokenHash: hashSessionToken(token),
    expiresAt,
    ip: headerBag.get('x-forwarded-for')?.split(',')[0]?.trim() ?? null,
    userAgent: headerBag.get('user-agent')?.slice(0, 400) ?? null,
  });

  const jar = await cookies();
  jar.set(SESSION_COOKIE, token, sessionCookieOptions());
}

export async function signUpAction(_previous: AuthState, formData: FormData): Promise<AuthState> {
  const email = text(formData, 'email', 254).toLowerCase();
  const password = text(formData, 'password', 400);
  const confirm = text(formData, 'confirm', 400);
  const company = text(formData, 'company');
  const contactName = text(formData, 'contactName', 80);
  const mcNumber = text(formData, 'mcNumber', 24);
  const next = safeNext(formData.get('next')?.toString(), '/pricing');

  if (!databaseUrl()) return { error: NO_DATABASE };

  if (!EMAIL.test(email)) return { error: 'That email address does not look right.' };
  if (password.length < MIN_PASSWORD_LENGTH) {
    return { error: `Use at least ${MIN_PASSWORD_LENGTH} characters for the password.` };
  }
  if (password !== confirm) return { error: 'The two passwords do not match.' };

  const store = await getStore();
  const created = await store.createUser({
    email,
    passwordHash: await hashPassword(password),
    company: company || null,
    contactName: contactName || null,
    mcNumber: mcNumber || null,
  });

  if (!created) return { error: 'An account already exists for that email. Sign in instead.' };

  await startSession(created.id);
  redirect(next);
}

export async function signInAction(_previous: AuthState, formData: FormData): Promise<AuthState> {
  const email = text(formData, 'email', 254).toLowerCase();
  const password = text(formData, 'password', 400);
  const next = safeNext(formData.get('next')?.toString(), '/audit');

  if (!databaseUrl()) return { error: NO_DATABASE };

  if (!EMAIL.test(email) || password.length === 0) {
    return { error: 'Enter your email and password.' };
  }

  const key = await clientKey(email);
  const limit = throttleCheck(key);
  if (!limit.ok) {
    return { error: `Too many attempts. Try again in ${limit.minutes} minute${limit.minutes === 1 ? '' : 's'}.` };
  }

  const store = await getStore();
  const user = await store.findUserByEmail(email);

  if (!user) {
    await burnPasswordCheck(password);
    throttleFail(key);
    return { error: 'Those credentials do not match an account.' };
  }

  if (!(await verifyPassword(password, user.passwordHash))) {
    throttleFail(key);
    return { error: 'Those credentials do not match an account.' };
  }

  throttleClear(key);
  await store.recordLogin(user.id);
  await startSession(user.id);
  redirect(next);
}

export async function signOutAction(): Promise<void> {
  const jar = await cookies();
  const token = jar.get(SESSION_COOKIE)?.value;
  if (token) {
    const store = await getStore();
    await store.deleteSession(hashSessionToken(token));
  }
  jar.delete(SESSION_COOKIE);
  redirect('/');
}

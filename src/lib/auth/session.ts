import { createHash, randomBytes } from 'node:crypto';

export const SESSION_COOKIE = 'mg_session';
export const SESSION_TTL_MS = 30 * 24 * 60 * 60 * 1000;

/** 256 bits from the OS. The raw token lives only in the cookie. */
export function newSessionToken(): string {
  return randomBytes(32).toString('base64url');
}

/**
 * Only the SHA-256 of the token is stored, so a dump of mg_sessions cannot be
 * replayed as a login.
 */
export function hashSessionToken(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}

export function sessionCookieOptions() {
  return {
    httpOnly: true,
    sameSite: 'lax' as const,
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: Math.floor(SESSION_TTL_MS / 1000),
  };
}

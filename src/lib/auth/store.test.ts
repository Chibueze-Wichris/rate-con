import { describe, expect, it } from 'vitest';

import { memoryStore } from './memory-store';

let counter = 0;
function uniqueEmail(): string {
  counter += 1;
  return `owner${counter}.${Date.now()}@brokerage.test`;
}

describe('session lifecycle (memory store)', () => {
  it('creates a user, refuses a duplicate email, and resolves a session', async () => {
    const store = memoryStore();
    const email = uniqueEmail();

    const user = await store.createUser({
      email,
      passwordHash: 'hash',
      company: 'Northbridge',
      contactName: 'Sam',
      mcNumber: 'MC-1',
    });
    expect(user).not.toBeNull();
    expect(await store.createUser({ email, passwordHash: 'other', company: null, contactName: null, mcNumber: null })).toBeNull();

    await store.createSession({
      userId: user!.id,
      tokenHash: 'token-hash',
      expiresAt: new Date(Date.now() + 60_000),
    });

    const resolved = await store.findUserBySession('token-hash');
    expect(resolved?.email).toBe(email);
    expect(resolved && 'passwordHash' in resolved).toBe(false);

    await store.deleteSession('token-hash');
    expect(await store.findUserBySession('token-hash')).toBeNull();
  });

  it('treats an expired session as no session', async () => {
    const store = memoryStore();
    const user = await store.createUser({
      email: uniqueEmail(),
      passwordHash: 'hash',
      company: null,
      contactName: null,
      mcNumber: null,
    });

    await store.createSession({ userId: user!.id, tokenHash: 'expired', expiresAt: new Date(Date.now() - 1000) });
    expect(await store.findUserBySession('expired')).toBeNull();
  });

  it('rewrites one open invoice instead of queueing a second', async () => {
    const store = memoryStore();
    const user = await store.createUser({
      email: uniqueEmail(),
      passwordHash: 'hash',
      company: null,
      contactName: null,
      mcNumber: null,
    });

    const first = await store.openInvoice({ userId: user!.id, plan: 'core', cadence: 'monthly', amountCents: 29_900, invoiceRef: 'MG-1' });
    const second = await store.openInvoice({ userId: user!.id, plan: 'growth', cadence: 'annual', amountCents: 799_000, invoiceRef: 'MG-2' });

    expect(second.id).toBe(first.id);
    expect(second.plan).toBe('growth');
    expect(second.cadence).toBe('annual');
    expect(await store.listSubscriptions(user!.id)).toHaveLength(1);
    expect((await store.listPending())[0]?.subscription.invoiceRef).toBe('MG-2');
  });
});

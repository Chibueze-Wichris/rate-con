import { describe, expect, it } from 'vitest';

import { MIN_PASSWORD_LENGTH, burnPasswordCheck, hashPassword, verifyPassword } from './password';

describe('password hashing', () => {
  it('round-trips a password', async () => {
    const encoded = await hashPassword('freight-invoices-2026');
    expect(encoded.startsWith('scrypt$16384$8$1$')).toBe(true);
    expect(await verifyPassword('freight-invoices-2026', encoded)).toBe(true);
  });

  it('rejects the wrong password and a tampered hash', async () => {
    const encoded = await hashPassword('freight-invoices-2026');
    expect(await verifyPassword('freight-invoices-2027', encoded)).toBe(false);
    expect(await verifyPassword('freight-invoices-2026', `${encoded}x`)).toBe(false);
    expect(await verifyPassword('freight-invoices-2026', 'not-a-hash')).toBe(false);
  });

  it('salts every hash, so two identical passwords differ', async () => {
    const [a, b] = await Promise.all([hashPassword('same-password'), hashPassword('same-password')]);
    expect(a).not.toBe(b);
    expect(await verifyPassword('same-password', a)).toBe(true);
    expect(await verifyPassword('same-password', b)).toBe(true);
  });

  it('burns a decoy check without throwing', async () => {
    await expect(burnPasswordCheck('anything')).resolves.toBeUndefined();
    expect(MIN_PASSWORD_LENGTH).toBeGreaterThanOrEqual(10);
  });
});

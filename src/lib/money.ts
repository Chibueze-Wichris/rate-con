/**
 * Money is integer cents, branded so a raw number can never wander in.
 * Every dollar in an audit passes through this module exactly once.
 */
export type Cents = number & { readonly __brand: 'Cents' };

export function cents(value: number): Cents {
  if (!Number.isInteger(value)) {
    throw new Error(`Cents must be an integer, received ${value}`);
  }
  return value as Cents;
}

export function fromDollars(value: number): Cents {
  return cents(Math.round(value * 100));
}

export const ZERO = cents(0);

export function add(a: Cents, b: Cents): Cents {
  return cents(a + b);
}

export function subtract(a: Cents, b: Cents): Cents {
  return cents(a - b);
}

export function min(a: Cents, b: Cents): Cents {
  return a <= b ? a : b;
}

export function max(a: Cents, b: Cents): Cents {
  return a >= b ? a : b;
}

export function sum(values: readonly Cents[]): Cents {
  return cents(values.reduce((total, value) => total + value, 0));
}

const usd = new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: 'USD',
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

export function formatUsd(value: Cents): string {
  return usd.format(value / 100);
}

/** Compact form for headline figures: $1,294 or $12,940. */
export function formatUsdCompact(value: Cents): string {
  return usd.format(value / 100).replace(/\.00$/, '');
}

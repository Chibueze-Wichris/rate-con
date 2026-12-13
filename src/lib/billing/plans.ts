import type { Cadence, PlanId } from '@/lib/auth/store';

export type PlanDefinition = {
  readonly id: PlanId;
  readonly name: string;
  readonly monthlyCents: number;
  readonly annualCents: number;
  readonly scope: string;
  readonly promise: string;
  readonly features: readonly string[];
  readonly featured?: boolean;
};

/**
 * Monthly buys the live watcher, the cards and the drafts. Annual buys the
 * memory: the 12-month back-audit, the accounting export and the carrier
 * scorecards — the things that compound and are painful to rebuild elsewhere.
 * Annual is priced at ten months.
 */
export const PLANS: readonly PlanDefinition[] = [
  {
    id: 'core',
    name: 'Core',
    monthlyCents: 29_900,
    annualCents: 299_000,
    scope: 'Up to 500 invoices a month, one forwarding address',
    promise: 'Forward the invoice. Get the card in Slack before AP opens the PDF.',
    features: [
      'Three-way match on every forwarded invoice',
      'Approval card in Slack or Teams with the mismatch named',
      'One-click short-pay dispute draft, human-sent',
      'Lane-level watch notes start compounding from invoice one',
    ],
    featured: true,
  },
  {
    id: 'growth',
    name: 'Growth',
    monthlyCents: 79_900,
    annualCents: 799_000,
    scope: 'Multi-entity, up to 3,000 invoices',
    promise: 'The same watcher across every entity, with the books wired in.',
    features: [
      'Everything in Core',
      'QuickBooks, Xero and NetSuite sync',
      'Carrier accessorial scorecards',
      'Separate forwarding addresses per entity',
    ],
  },
  {
    id: 'desk',
    name: 'Desk',
    monthlyCents: 199_900,
    annualCents: 1_999_000,
    scope: 'Your whole AP/AR reconciliation',
    promise: 'We run the desk with you, and back-audit the year behind you.',
    features: [
      'Everything in Growth',
      'Historical 12-month back-audit',
      'Dedicated reconciliation desk and white-glove onboarding',
      'Recovery-linked fee, modelled against your book before you sign',
    ],
  },
];

export const ANNUAL_UNLOCKS: readonly string[] = [
  '12-month historical back-audit',
  'QuickBooks / Xero / NetSuite CSV export',
  'Carrier accessorial scorecards',
];

export function planById(id: string): PlanDefinition | undefined {
  return PLANS.find((plan) => plan.id === id);
}

export function isPlanId(value: unknown): value is PlanId {
  return value === 'core' || value === 'growth' || value === 'desk';
}

export function isCadence(value: unknown): value is Cadence {
  return value === 'monthly' || value === 'annual';
}

export function priceFor(plan: PlanDefinition, cadence: Cadence): number {
  return cadence === 'annual' ? plan.annualCents : plan.monthlyCents;
}

export function dollars(cents: number): string {
  const whole = cents / 100;
  return whole.toLocaleString('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  });
}

export function cadenceLabel(cadence: Cadence): string {
  return cadence === 'annual' ? 'per year' : 'per month';
}

/** `MG-2026-7Q4F`: quotable on a phone call, unique enough to reconcile. */
export function newInvoiceRef(now: Date = new Date()): string {
  const alphabet = 'ACDEFGHJKLMNPQRTUVWXY34679';
  let suffix = '';
  for (let index = 0; index < 4; index += 1) {
    suffix += alphabet[Math.floor(Math.random() * alphabet.length)];
  }
  return `MG-${now.getUTCFullYear()}-${suffix}`;
}

/** The 30-day cash-recovery guarantee, stated once so every screen agrees. */
export const GUARANTEE = {
  headline: '30-day cash-recovery guarantee',
  body:
    'If MarginGuard does not catch at least three times the monthly fee in unapproved charges in your first 30 days, you get a full refund. You keep the watch notes.',
  thresholdMonthlyCents: 89_700,
} as const;

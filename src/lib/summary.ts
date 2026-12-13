import { cents, sum, ZERO, type Cents } from './money';
import type { AccessorialKind, LineVerdict, LoadAudit, LoadVerdict } from './domain';

export type KindBreakdown = {
  readonly kind: AccessorialKind;
  readonly label: string;
  readonly lines: number;
  readonly atRiskCents: Cents;
  readonly invoicedCents: Cents;
};

export type PortfolioSummary = {
  readonly audits: readonly LoadAudit[];
  readonly counts: Record<LoadVerdict, number>;
  readonly totals: {
    readonly invoicedCents: Cents;
    readonly approvedCents: Cents;
    readonly recoverableCents: Cents;
    readonly heldCents: Cents;
    readonly atRiskCents: Cents;
  };
  readonly byKind: readonly KindBreakdown[];
  readonly byCarrier: readonly {
    readonly carrier: string;
    readonly loads: number;
    readonly atRiskCents: Cents;
  }[];
  /** Share of the invoice value that should not have been paid as submitted. */
  readonly atRiskRate: number;
};

const KIND_LABELS: Record<AccessorialKind, string> = {
  linehaul: 'Linehaul',
  fuel: 'Fuel surcharge',
  detention: 'Detention',
  layover: 'Layover',
  liftgate: 'Liftgate',
  lumper: 'Lumper / unloading',
  tonu: 'TONU',
  extraStop: 'Extra stop',
  residential: 'Residential delivery',
  unknown: 'Unclassified',
};

export function kindLabel(kind: AccessorialKind): string {
  return KIND_LABELS[kind];
}

/**
 * The label used in findings lists. "Linehaul" is a poor description of a
 * duplicate invoice, so the rule wins when it says more than the charge type.
 */
export function findingLabel(line: LineVerdict): string {
  if ('rule' in line) {
    switch (line.rule) {
      case 'duplicate-invoice':
        return 'Duplicate invoice';
      case 'fuel-included':
        return 'Fuel on an all-in rate';
      case 'detention-no-terms':
        return 'Detention, no terms agreed';
      case 'detention-no-evidence':
        return 'Detention, no release time';
      case 'detention-clock':
        return 'Detention clock';
      case 'detention-cap':
        return 'Detention rate and cap';
      case 'tonu-delivered':
        return 'TONU on a delivered load';
      case 'liftgate-unauthorized':
        return 'Unauthorised liftgate';
      case 'lumper-no-receipt':
        return 'Lumper, no receipt';
      default:
        break;
    }
  }
  return KIND_LABELS[line.kind];
}

export function atRiskOf(line: LineVerdict): Cents {
  if (line.status === 'shortPay' || line.status === 'dispute') return line.varianceCents;
  if (line.status === 'needsEvidence') return line.heldCents;
  return ZERO;
}

export function summarise(audits: readonly LoadAudit[]): PortfolioSummary {
  const counts: Record<LoadVerdict, number> = { clean: 0, recoverable: 0, review: 0 };
  for (const audit of audits) counts[audit.verdict] += 1;

  const kinds = new Map<AccessorialKind, { lines: number; atRisk: number; invoiced: number }>();
  for (const audit of audits) {
    for (const line of audit.lines) {
      const entry = kinds.get(line.kind) ?? { lines: 0, atRisk: 0, invoiced: 0 };
      entry.lines += 1;
      entry.atRisk += atRiskOf(line);
      entry.invoiced += line.invoicedCents;
      kinds.set(line.kind, entry);
    }
  }

  const byKind = [...kinds.entries()]
    .map(([kind, entry]) => ({
      kind,
      label: KIND_LABELS[kind],
      lines: entry.lines,
      atRiskCents: cents(entry.atRisk),
      invoicedCents: cents(entry.invoiced),
    }))
    .sort((a, b) => b.atRiskCents - a.atRiskCents);

  const carrierTotals = new Map<string, { loads: number; atRisk: number }>();
  for (const audit of audits) {
    const entry = carrierTotals.get(audit.carrierName) ?? { loads: 0, atRisk: 0 };
    entry.loads += 1;
    entry.atRisk += audit.totals.atRiskCents;
    carrierTotals.set(audit.carrierName, entry);
  }

  const invoicedCents = sum(audits.map((audit) => audit.totals.invoicedCents));
  const recoverableCents = sum(audits.map((audit) => audit.totals.recoverableCents));
  const heldCents = sum(audits.map((audit) => audit.totals.heldCents));

  return {
    audits,
    counts,
    totals: {
      invoicedCents,
      approvedCents: sum(audits.map((audit) => audit.totals.approvedCents)),
      recoverableCents,
      heldCents,
      atRiskCents: cents(recoverableCents + heldCents),
    },
    byKind,
    byCarrier: [...carrierTotals.entries()]
      .map(([carrier, entry]) => ({
        carrier,
        loads: entry.loads,
        atRiskCents: cents(entry.atRisk),
      }))
      .sort((a, b) => b.atRiskCents - a.atRiskCents),
    atRiskRate: invoicedCents > 0 ? (recoverableCents + heldCents) / invoicedCents : 0,
  };
}

export function billingIntegrity(audits: readonly LoadAudit[]): {
  readonly carriersWithFindings: number;
  readonly repeatCarriers: readonly string[];
} {
  const perCarrier = new Map<string, number>();
  for (const audit of audits) {
    if (audit.totals.atRiskCents > 0) {
      perCarrier.set(audit.carrierName, (perCarrier.get(audit.carrierName) ?? 0) + 1);
    }
  }
  return {
    carriersWithFindings: perCarrier.size,
    repeatCarriers: [...perCarrier.entries()].filter(([, n]) => n > 1).map(([name]) => name),
  };
}

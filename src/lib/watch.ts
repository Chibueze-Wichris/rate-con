import type { LoadAudit, LineVerdict } from '@/lib/domain';
import { kindLabel } from '@/lib/summary';

export type WatchSeed = {
  readonly carrier: string;
  readonly origin: string;
  readonly dest: string;
  readonly chargeKind: string;
  readonly atRiskCents: number;
  readonly loadNumber: string;
  readonly action: string;
};

export type WatchAction = 'caught' | 'approved' | 'short_paid' | 'disputed' | 'held' | 'waived';

/** Stable identity for "this kind of charge, this carrier, this lane". */
export function watchKey(seed: Pick<WatchSeed, 'carrier' | 'origin' | 'dest' | 'chargeKind'>): string {
  return [seed.carrier.trim().toLowerCase(), seed.origin.trim().toLowerCase(), seed.dest.trim().toLowerCase(), seed.chargeKind]
    .join('|');
}

/**
 * Every line that is not approved cleanly becomes a note, whether the engine
 * caught it or a human waived it. Waiving is the more valuable signal: it is
 * a person telling us the rate con really does allow that charge.
 */
export function watchSeeds(audit: LoadAudit, lane: { carrier: string; origin: string; dest: string }, action: WatchAction): WatchSeed[] {
  return audit.lines
    .filter((line: LineVerdict) => line.status !== 'approve')
    .map((line) => ({
      carrier: lane.carrier,
      origin: lane.origin,
      dest: lane.dest,
      chargeKind: line.kind === 'unknown' ? 'unclassified' : line.kind,
      atRiskCents:
        line.status === 'needsEvidence' ? line.invoicedCents : line.status === 'dispute' ? line.varianceCents : line.varianceCents,
      loadNumber: audit.loadNumber,
      action,
    }));
}

export function watchLabel(chargeKind: string): string {
  return chargeKind === 'unclassified' ? 'Unclassified charge' : kindLabel(chargeKind as never);
}

export type WatchSummary = {
  readonly carrier: string;
  readonly origin: string;
  readonly dest: string;
  readonly chargeKind: string;
  readonly occurrences: number;
  readonly atRiskCents: number;
  readonly lastAction: string;
  readonly lastLoad: string | null;
  readonly lastSeen: Date;
};

export function laneLabel(note: { origin: string | null; dest: string | null }): string {
  if (!note.origin && !note.dest) return 'Any lane';
  return `${note.origin || '—'} → ${note.dest || '—'}`;
}

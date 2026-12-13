import { describe, expect, it } from 'vitest';

import type { LoadAudit } from './domain';
import { laneLabel, watchKey, watchLabel, watchSeeds } from './watch';

const audit = {
  loadNumber: 'MG-4472',
  lines: [
    { lineNo: 1, kind: 'linehaul', status: 'approve', invoicedCents: 200000, varianceCents: 0 },
    { lineNo: 2, kind: 'detention', status: 'dispute', invoicedCents: 18750, varianceCents: 18750 },
    { lineNo: 3, kind: 'unknown', status: 'needsEvidence', invoicedCents: 9000, varianceCents: 0 },
  ],
} as unknown as LoadAudit;

describe('watch notes', () => {
  it('notes every non-approved line, and nothing else', () => {
    const seeds = watchSeeds(audit, { carrier: 'Blackwater Haulage', origin: 'Laredo, TX', dest: 'Memphis, TN' }, 'caught');
    expect(seeds).toHaveLength(2);
    expect(seeds.map((seed) => seed.chargeKind)).toEqual(['detention', 'unclassified']);
    expect(seeds[0]?.atRiskCents).toBe(18_750);
    expect(seeds[0]?.action).toBe('caught');
  });

  it('keys a note by carrier, lane and charge so repeats collapse', () => {
    const key = watchKey({ carrier: 'Blackwater Haulage', origin: 'Laredo, TX', dest: 'Memphis, TN', chargeKind: 'detention' });
    expect(key).toBe('blackwater haulage|laredo, tx|memphis, tn|detention');
    expect(
      watchKey({ carrier: ' blackwater haulage ', origin: 'Laredo, TX ', dest: 'Memphis, TN', chargeKind: 'detention' }),
    ).toBe(key);
  });

  it('renders lane and charge labels', () => {
    expect(laneLabel({ origin: 'Laredo, TX', dest: 'Memphis, TN' })).toBe('Laredo, TX → Memphis, TN');
    expect(laneLabel({ origin: null, dest: null })).toBe('Any lane');
    expect(watchLabel('unclassified')).toBe('Unclassified charge');
    expect(watchLabel('detention')).toBe('Detention');
  });
});

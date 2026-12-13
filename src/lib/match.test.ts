import { describe, expect, it } from 'vitest';

import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { CORPUS } from './corpus';
import { matchLoad, ceilToQuarter, hoursBetween, partitionHolds } from './match';
import { cents, formatUsd, type Cents } from './money';
import { draftDispute } from './dispute';
import { summarise } from './summary';
import type { Invoice, InvoiceLine, Pod, RateCon } from './domain';

/* ------------------------------------------------------------------ */
/* Fixtures                                                            */
/* ------------------------------------------------------------------ */

const carrier = {
  name: 'Test Carrier LLC',
  mcNumber: '123456',
  dotNumber: '7654321',
};

function rateCon(overrides: Partial<RateCon> = {}): RateCon {
  return {
    loadNumber: 'MG-0001',
    revision: 1,
    issuedOn: '2026-01-01',
    broker: { name: 'Test Broker LLC', mcNumber: '999999', dotNumber: '1111111' },
    carrier,
    stops: [],
    linehaulCents: cents(100000),
    fuelIncluded: true,
    fuelCents: null,
    totalToCarrierCents: cents(100000),
    accessorials: {
      detention: {
        freeHours: 2,
        hourlyRateCents: cents(5000),
        maxChargeCents: cents(15000),
        clock: 'laterOfAppointmentAndCheckIn',
        noticeRequiredBeforeFreeTimeExpires: true,
        requiresFacilitySignature: true,
        clauseText: 'Detention: 2 hours free, $50.00/hr, $150.00 maximum.',
      },
      tonuCents: cents(20000),
      layoverCentsPerDay: cents(25000),
      lumperCapCents: cents(15000),
      lumperRequiresReceipt: true,
      liftgateAuthorized: false,
      extraStopCents: null,
      requiresPreApproval: true,
      clauseText: 'No accessorial is payable unless stated here or approved in writing.',
    },
    paymentTermsDays: 30,
    documentPath: '/rate-con.pdf',
    ...overrides,
  };
}

function line(overrides: Partial<InvoiceLine> = {}): InvoiceLine {
  return {
    lineNo: 1,
    kind: 'linehaul',
    rawDescription: 'Linehaul',
    quantity: 1,
    unit: 'flat',
    rateCents: cents(100000),
    amountCents: cents(100000),
    ...overrides,
  };
}

function invoice(lines: InvoiceLine[]): Invoice {
  return {
    invoiceNumber: 'INV-1',
    loadNumber: 'MG-0001',
    carrierName: carrier.name,
    invoiceDate: '2026-01-05',
    lines,
    totalCents: cents(lines.reduce((total, item) => total + item.amountCents, 0)),
    documentPath: '/invoice.pdf',
  };
}

function pod(overrides: Partial<Pod> = {}): Pod {
  return {
    loadNumber: 'MG-0001',
    signed: true,
    signerName: 'Dock Clerk',
    deliveredOn: '2026-01-03',
    stops: [
      {
        type: 'delivery',
        facility: 'Test DC',
        appointment: '2026-01-03T09:00:00',
        arrival: '2026-01-03T08:40:00',
        checkIn: '2026-01-03T09:05:00',
        departure: '2026-01-03T10:00:00',
        signaturePresent: true,
        notes: [],
      },
    ],
    lumperReceiptAttached: false,
    detentionFormAttached: false,
    documentPath: '/pod.pdf',
    ...overrides,
  };
}

const detentionLine = (hours: number, rate: number) =>
  line({
    lineNo: 2,
    kind: 'detention',
    rawDescription: 'Detention',
    quantity: hours,
    unit: 'hour',
    rateCents: cents(rate),
    amountCents: cents(Math.round(hours * rate)),
  });

/* ------------------------------------------------------------------ */
/* Time                                                                */
/* ------------------------------------------------------------------ */

describe('time arithmetic', () => {
  it('rounds billable time up to the quarter hour, never down', () => {
    expect(ceilToQuarter(0)).toBe(0);
    expect(ceilToQuarter(1.01)).toBe(1.25);
    expect(ceilToQuarter(1.55)).toBe(1.75);
    expect(ceilToQuarter(2)).toBe(2);
  });

  it('measures hours between timestamps', () => {
    expect(hoursBetween('2026-01-03T08:00:00', '2026-01-03T10:30:00')).toBeCloseTo(2.5, 5);
  });
});

/* ------------------------------------------------------------------ */
/* Detention                                                           */
/* ------------------------------------------------------------------ */

describe('detention', () => {
  it('disputes a claim for time that sits inside the free window', () => {
    const audit = matchLoad({
      rateCon: rateCon(),
      invoice: invoice([line(), detentionLine(2, 5000)]),
      pod: pod(),
    });
    const detention = audit.lines[1]!;
    // On site 08:40-10:00, clock starts 09:05 (later of appt 09:00 and check-in 09:05),
    // free time ends 11:05, so no billable time at all.
    expect(detention.status).toBe('dispute');
    expect(detention.status === 'dispute' && detention.varianceCents).toBe(cents(10000));
  });

  it('short-pays hours the rate confirmation does not support', () => {
    const audit = matchLoad({
      rateCon: rateCon(),
      invoice: invoice([
        line(),
        detentionLine(4.5, 7500),
      ]),
      pod: pod({
        stops: [
          {
            type: 'delivery',
            facility: 'Test DC',
            appointment: '2026-01-03T06:00:00',
            arrival: '2026-01-03T05:41:00',
            checkIn: '2026-01-03T05:58:00',
            departure: '2026-01-03T11:22:00',
            signaturePresent: true,
            notes: ['Driver notified broker at 07:41.'],
          },
        ],
      }),
    });
    const detention = audit.lines[1]!;
    // 06:00 + 2h = 08:00; 08:00 -> 11:22 = 3.37h -> 3.50h x $50 = $175, capped at $150.
    expect(detention.status).toBe('shortPay');
    if (detention.status === 'shortPay') {
      expect(detention.allowedCents).toBe(cents(15000));
      expect(detention.varianceCents).toBe(cents(18750));
      expect(detention.rule).toBe('detention-cap');
    }
  });

  it('ignores a clock the rate confirmation does not use', () => {
    const audit = matchLoad({
      rateCon: rateCon({
        accessorials: {
          ...rateCon().accessorials,
          detention: {
            freeHours: 2,
            hourlyRateCents: cents(6500),
            maxChargeCents: cents(25000),
            clock: 'laterOfAppointmentAndCheckIn',
            noticeRequiredBeforeFreeTimeExpires: false,
            requiresFacilitySignature: true,
            clauseText: 'Detention: 2 hours free after the later of appointment and check-in.',
          },
        },
      }),
      invoice: invoice([
        line({ amountCents: cents(115000) }),
        line({
          lineNo: 2,
          kind: 'detention',
          rawDescription: 'Detention — billed from arrival',
          quantity: 4.45,
          unit: 'hour',
          rateCents: cents(7500),
          amountCents: cents(33375),
        }),
      ]),
      pod: pod({
        stops: [
          {
            type: 'delivery',
            facility: 'Test DC',
            appointment: '2026-01-03T09:00:00',
            arrival: '2026-01-03T08:13:00',
            checkIn: '2026-01-03T09:07:00',
            departure: '2026-01-03T12:40:00',
            signaturePresent: true,
            notes: [],
          },
        ],
      }),
    });
    const detention = audit.lines[1]!;
    // 09:07 + 2h = 11:07; 11:07 -> 12:40 = 1.55h -> 1.75h x $65 = $113.75
    expect(detention.status).toBe('shortPay');
    if (detention.status === 'shortPay') {
      expect(detention.allowedCents).toBe(cents(11375));
      expect(detention.varianceCents).toBe(cents(22000));
      expect(detention.rule).toBe('detention-clock');
    }
  });

  it('holds rather than disputes when the POD has no release time', () => {
    const audit = matchLoad({
      rateCon: rateCon(),
      invoice: invoice([line(), detentionLine(3, 7500)]),
      pod: pod({
        stops: [
          {
            type: 'delivery',
            facility: 'Test DC',
            appointment: '2026-01-03T10:30:00',
            arrival: '2026-01-03T10:14:00',
            checkIn: '2026-01-03T10:20:00',
            signaturePresent: true,
            notes: [],
          },
        ],
      }),
    });
    const detention = audit.lines[1]!;
    expect(detention.status).toBe('needsEvidence');
    if (detention.status === 'needsEvidence') {
      expect(detention.heldCents).toBe(cents(22500));
      expect(detention.rule).toBe('detention-no-evidence');
    }
  });

  it('holds when the rate confirmation is silent on detention', () => {
    const silent = rateCon();
    const audit = matchLoad({
      rateCon: rateCon({
        accessorials: { ...silent.accessorials, detention: null },
      }),
      invoice: invoice([line({ amountCents: cents(209000) }), detentionLine(4, 6000)]),
      pod: pod(),
    });
    const detention = audit.lines[1]!;
    expect(detention.status).toBe('needsEvidence');
    if (detention.status === 'needsEvidence') {
      expect(detention.rule).toBe('detention-no-terms');
      expect(detention.missing.length).toBeGreaterThan(0);
    }
  });
});

/* ------------------------------------------------------------------ */
/* Other rules                                                         */
/* ------------------------------------------------------------------ */

describe('accessorial rules', () => {
  it('disputes an unauthorised liftgate', () => {
    const audit = matchLoad({
      rateCon: rateCon(),
      invoice: invoice([
        line(),
        line({ lineNo: 2, kind: 'liftgate', rawDescription: 'Liftgate', amountCents: cents(18500) }),
      ]),
      pod: pod(),
    });
    expect(audit.lines[1]!.status).toBe('dispute');
    expect(audit.totals.recoverableCents).toBe(cents(18500));
  });

  it('holds a lumper with no receipt and short-pays one over the cap', () => {
    const withoutReceipt = matchLoad({
      rateCon: rateCon(),
      invoice: invoice([
        line(),
        line({ lineNo: 2, kind: 'lumper', rawDescription: 'Lumper', amountCents: cents(17500) }),
      ]),
      pod: pod(),
    });
    expect(withoutReceipt.lines[1]!.status).toBe('needsEvidence');

    const receipted = matchLoad({
      rateCon: rateCon(),
      invoice: invoice([
        line(),
        line({ lineNo: 2, kind: 'lumper', rawDescription: 'Lumper', amountCents: cents(17500) }),
      ]),
      pod: pod({ lumperReceiptAttached: true }),
    });
    expect(receipted.lines[1]!.status).toBe('shortPay');
    if (receipted.lines[1]!.status === 'shortPay') {
      expect(receipted.lines[1]!.allowedCents).toBe(cents(15000));
    }
  });

  it('disputes a TONU on a load that delivered', () => {
    const audit = matchLoad({
      rateCon: rateCon(),
      invoice: invoice([
        line(),
        line({ lineNo: 2, kind: 'tonu', rawDescription: 'Truck ordered not used', amountCents: cents(20000) }),
      ]),
      pod: pod(),
    });
    expect(audit.lines[1]!.status).toBe('dispute');
    if (audit.lines[1]!.status === 'dispute') {
      expect(audit.lines[1]!.rule).toBe('tonu-delivered');
    }
  });

  it('disputes fuel on an all-in rate', () => {
    const audit = matchLoad({
      rateCon: rateCon(),
      invoice: invoice([
        line({ amountCents: cents(98000) }),
        line({ lineNo: 2, kind: 'fuel', rawDescription: 'Fuel surcharge', amountCents: cents(31200) }),
      ]),
      pod: pod(),
    });
    expect(audit.lines[1]!.status).toBe('dispute');
    if (audit.lines[1]!.status === 'dispute') {
      expect(audit.lines[1]!.rule).toBe('fuel-included');
    }
  });

  it('disputes a duplicate submission against the paid original', () => {
    const audit = matchLoad({
      rateCon: rateCon(),
      invoice: invoice([line({ amountCents: cents(242000) })]),
      pod: pod(),
      priorInvoices: [
        {
          invoiceNumber: 'INV-0',
          loadNumber: 'MG-0001',
          carrierName: carrier.name,
          invoiceDate: '2026-01-02',
          lines: [],
          totalCents: cents(242000),
          documentPath: '/prior.pdf',
        },
      ],
    });
    expect(audit.lines[0]!.status).toBe('dispute');
    expect(audit.totals.approvedCents).toBe(cents(0));
    expect(audit.verdict).toBe('recoverable');
  });

  it('approves a linehaul that matches', () => {
    const audit = matchLoad({ rateCon: rateCon(), invoice: invoice([line()]), pod: pod() });
    expect(audit.verdict).toBe('clean');
    expect(audit.totals.approvedCents).toBe(cents(100000));
  });
});

/* ------------------------------------------------------------------ */
/* Invariants                                                          */
/* ------------------------------------------------------------------ */

describe('invariants', () => {
  it('partitions every invoiced dollar across approved, recoverable and held', () => {
    for (const load of CORPUS) {
      const audit = matchLoad({
        rateCon: load.rateCon,
        invoice: load.invoice,
        pod: load.pod,
        priorInvoices: load.priorInvoices,
      });
      expect(partitionHolds(audit)).toBe(true);
      expect(audit.totals.approvedCents + audit.totals.recoverableCents + audit.totals.heldCents).toBe(
        audit.totals.invoicedCents,
      );
      expect(audit.totals.atRiskCents).toBe(audit.totals.recoverableCents + audit.totals.heldCents);
    }
  });

  it('is deterministic: the same three documents always produce the same audit', () => {
    const first = CORPUS.map((load) =>
      JSON.stringify(matchLoad({ rateCon: load.rateCon, invoice: load.invoice, pod: load.pod })),
    );
    const second = CORPUS.map((load) =>
      JSON.stringify(matchLoad({ rateCon: load.rateCon, invoice: load.invoice, pod: load.pod })),
    );
    expect(first).toEqual(second);
  });
});

/* ------------------------------------------------------------------ */
/* Golden set                                                          */
/* ------------------------------------------------------------------ */

type ExpectedFixture = {
  loadNumber: string;
  verdict: string;
  totals: Record<string, number>;
  lines: {
    lineNo: number;
    status: string;
    allowedCents?: number;
    varianceCents?: number;
    heldCents?: number;
    rule?: string;
  }[];
};

describe('golden set', () => {
  const dir = join(process.cwd(), 'evals', 'expected');
  const fixtures: ExpectedFixture[] = CORPUS.map((load) =>
    JSON.parse(readFileSync(join(dir, `${load.loadNumber}.json`), 'utf8')),
  );

  it('reproduces every hand-verified verdict', () => {
    for (const fixture of fixtures) {
      const load = CORPUS.find((candidate) => candidate.loadNumber === fixture.loadNumber)!;
      const audit = matchLoad({
        rateCon: load.rateCon,
        invoice: load.invoice,
        pod: load.pod,
        priorInvoices: load.priorInvoices,
      });
      expect(audit.verdict).toBe(fixture.verdict);
      expect(audit.totals.invoicedCents).toBe(fixture.totals.invoicedCents);
      expect(audit.totals.approvedCents).toBe(fixture.totals.approvedCents);
      expect(audit.totals.recoverableCents).toBe(fixture.totals.recoverableCents);
      expect(audit.totals.heldCents).toBe(fixture.totals.heldCents);
      for (const expected of fixture.lines) {
        const actual = audit.lines.find((item) => item.lineNo === expected.lineNo)!;
        expect(actual.status).toBe(expected.status);
        if (expected.allowedCents !== undefined) expect(actual.allowedCents).toBe(expected.allowedCents);
        if (expected.varianceCents !== undefined) {
          expect('varianceCents' in actual && actual.varianceCents).toBe(expected.varianceCents);
        }
        if (expected.heldCents !== undefined) {
          expect('heldCents' in actual && actual.heldCents).toBe(expected.heldCents);
        }
        if (expected.rule !== undefined) expect('rule' in actual && actual.rule).toBe(expected.rule);
      }
    }
  });
});

/* ------------------------------------------------------------------ */
/* Dispute drafting and portfolio maths                                */
/* ------------------------------------------------------------------ */

describe('dispute drafting', () => {
  it('never claims a figure the citations do not support', () => {
    const load = CORPUS.find((candidate) => candidate.loadNumber === 'MG-4472')!;
    const audit = matchLoad({ rateCon: load.rateCon, invoice: load.invoice, pod: load.pod });
    const draft = draftDispute(audit, {
      broker: { name: 'Northbridge Freight Solutions LLC', mcNumber: '1184402' },
    });
    expect(draft.subject).toContain('MG-4472');
    expect(draft.body).toContain(formatUsd(cents(18750) as Cents));
    expect(draft.body).toContain('maximum $150.00 per load');
    expect(draft.body).toContain('11:22');
    expect(draft.body).toContain('Nothing is sent automatically');
    expect(draft.kind).toBe('short-pay');
  });

  it('writes a document request when the only finding is a hold', () => {
    const load = CORPUS.find((candidate) => candidate.loadNumber === 'MG-4474')!;
    const audit = matchLoad({ rateCon: load.rateCon, invoice: load.invoice, pod: load.pod });
    const draft = draftDispute(audit, { broker: { name: 'Northbridge Freight Solutions LLC', mcNumber: '1184402' } });
    expect(draft.kind).toBe('document-request');
    expect(draft.body).toContain('held $175.00 pending documentation');
  });
});

describe('portfolio summary', () => {
  it('aggregates the corpus without losing a cent', () => {
    const audits = CORPUS.map((load) =>
      matchLoad({ rateCon: load.rateCon, invoice: load.invoice, pod: load.pod, priorInvoices: load.priorInvoices }),
    );
    const summary = summarise(audits);
    expect(summary.totals.invoicedCents).toBe(cents(2110325));
    expect(summary.totals.recoverableCents).toBe(cents(352450));
    expect(summary.totals.heldCents).toBe(cents(64000));
    expect(summary.counts).toEqual({ clean: 1, recoverable: 6, review: 3 });
    expect(summary.byKind[0]?.kind).toBe('linehaul');
  });
});

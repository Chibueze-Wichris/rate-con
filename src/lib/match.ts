import {
  cents,
  formatUsd,
  max as maxCents,
  min as minCents,
  subtract,
  sum,
  ZERO,
  type Cents,
} from './money';
import type {
  AccessorialKind,
  Citation,
  DetentionClock,
  DetentionTerms,
  Invoice,
  InvoiceLine,
  LineVerdict,
  LoadAudit,
  LoadVerdict,
  MatchInput,
  MathStep,
  Pod,
  PodStop,
  RateCon,
  RuleId,
} from './domain';

/* ------------------------------------------------------------------ */
/* Time arithmetic                                                     */
/* ------------------------------------------------------------------ */

export function hoursBetween(from: string, to: string): number {
  const start = new Date(from).getTime();
  const end = new Date(to).getTime();
  if (Number.isNaN(start) || Number.isNaN(end)) return 0;
  return (end - start) / 3_600_000;
}

/**
 * Carriers bill detention in quarter hours and round up. We round up too:
 * the engine should never invent a dispute by shaving a quarter hour.
 */
export function ceilToQuarter(hours: number): number {
  return Math.ceil(hours * 4) / 4;
}

function clockStart(
  clock: DetentionClock,
  stop: PodStop,
): { at: string | undefined; label: string } {
  switch (clock) {
    case 'arrival':
      return { at: stop.arrival, label: 'driver arrival' };
    case 'checkIn':
      return { at: stop.checkIn, label: 'driver check-in' };
    case 'appointment':
      return { at: stop.appointment, label: 'scheduled appointment' };
    case 'laterOfAppointmentAndCheckIn': {
      if (!stop.appointment) return { at: stop.checkIn, label: 'driver check-in' };
      if (!stop.checkIn) return { at: stop.appointment, label: 'scheduled appointment' };
      const later =
        new Date(stop.appointment).getTime() >= new Date(stop.checkIn).getTime()
          ? stop.appointment
          : stop.checkIn;
      return {
        at: later,
        label:
          later === stop.appointment
            ? 'scheduled appointment (later than check-in)'
            : 'driver check-in (later than appointment)',
      };
    }
  }
}

function clock(iso: string | undefined): string {
  if (!iso) return '—';
  const date = new Date(iso);
  return date.toLocaleTimeString('en-US', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
    timeZone: 'UTC',
  });
}

function day(iso: string | undefined): string {
  if (!iso) return '—';
  return new Date(iso).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    timeZone: 'UTC',
  });
}

/* ------------------------------------------------------------------ */
/* Verdict constructors — the only way a line verdict is made          */
/* ------------------------------------------------------------------ */

type LineMeta = {
  line: InvoiceLine;
  citations: Citation[];
};

function base(meta: LineMeta) {
  return {
    lineNo: meta.line.lineNo,
    kind: meta.line.kind,
    description: meta.line.rawDescription,
    invoicedCents: meta.line.amountCents,
    citations: meta.citations,
  } as const;
}

function approve(meta: LineMeta, allowedCents: Cents, note?: string): LineVerdict {
  return { ...base(meta), status: 'approve', allowedCents, ...(note ? { note } : {}) };
}

function shortPay(
  meta: LineMeta,
  allowedCents: Cents,
  rule: RuleId,
  reasons: string[],
  math: MathStep[],
): LineVerdict {
  return {
    ...base(meta),
    status: 'shortPay',
    allowedCents,
    varianceCents: subtract(meta.line.amountCents, allowedCents),
    rule,
    reasons,
    math,
  };
}

function dispute(meta: LineMeta, rule: RuleId, reasons: string[], math: MathStep[]): LineVerdict {
  return {
    ...base(meta),
    status: 'dispute',
    allowedCents: 0 as const,
    varianceCents: meta.line.amountCents,
    rule,
    reasons,
    math,
  };
}

function hold(
  meta: LineMeta,
  rule: RuleId,
  reasons: string[],
  missing: string[],
  math: MathStep[] = [],
): LineVerdict {
  return {
    ...base(meta),
    status: 'needsEvidence',
    allowedCents: 0 as const,
    heldCents: meta.line.amountCents,
    rule,
    reasons,
    missing,
    math,
  };
}

/* ------------------------------------------------------------------ */
/* Citations                                                           */
/* ------------------------------------------------------------------ */

function invoiceCitation(line: InvoiceLine): Citation {
  return {
    document: 'invoice',
    field: `Line ${line.lineNo} — ${line.rawDescription}`,
    quote: describeLine(line),
  };
}

function describeLine(line: InvoiceLine): string {
  if (line.unit === 'hour' && line.rateCents !== null) {
    return `${line.quantity} hr @ ${formatUsd(line.rateCents)}/hr = ${formatUsd(line.amountCents)}`;
  }
  if (line.unit === 'day' && line.rateCents !== null) {
    return `${line.quantity} day @ ${formatUsd(line.rateCents)}/day = ${formatUsd(line.amountCents)}`;
  }
  return line.rawDescription;
}

function podTimeline(stop: PodStop): Citation {
  const parts = [
    `appointment ${day(stop.appointment)} ${clock(stop.appointment)}`,
    `arrival ${clock(stop.arrival)}`,
    `check-in ${clock(stop.checkIn)}`,
    `departure ${clock(stop.departure)}`,
  ];
  return {
    document: 'pod',
    field: `POD in/out times — ${stop.facility}`,
    quote: parts.join(' · '),
  };
}

function rateConCitation(quote: string, field = 'Accessorial terms'): Citation {
  return { document: 'rate-con', field, quote };
}

/* ------------------------------------------------------------------ */
/* Rules                                                               */
/* ------------------------------------------------------------------ */

function detentionRule(rateCon: RateCon, invoice: InvoiceLine, pod: Pod): LineVerdict {
  const terms = rateCon.accessorials.detention;
  const stop =
    pod.stops.find((candidate) => candidate.type === 'delivery' && candidate.departure) ??
    pod.stops.find((candidate) => candidate.type === 'delivery') ??
    pod.stops[pod.stops.length - 1];

  const citations: Citation[] = [
    rateConCitation(
      terms?.clauseText ?? rateCon.accessorials.clauseText,
      terms ? 'Detention clause' : 'Accessorial clause (no detention terms)',
    ),
    invoiceCitation(invoice),
  ];
  if (stop) citations.push(podTimeline(stop));

  const meta: LineMeta = { line: invoice, citations };

  /* 1. The rate con has no detention terms. Nobody agreed a number. */
  if (!terms) {
    return hold(
      meta,
      'detention-no-terms',
      [
        'The rate confirmation is silent on detention: no free time, no hourly rate, no cap.',
        'A charge that was never written down cannot be validated by arithmetic, so this is a human decision.',
      ],
      [
        'Detention terms from the broker (free time, hourly rate, cap)',
        'Written pre-approval before the charge was incurred',
      ],
    );
  }

  /* 2. No in/out times on the POD. The claim is unverifiable, not provably wrong. */
  if (!stop || !stop.arrival || !stop.departure) {
    return hold(
      meta,
      'detention-no-evidence',
      [
        'The POD does not record both an arrival and a departure time for the stop.',
        `The rate confirmation requires facility in/out times${terms.requiresFacilitySignature ? ' and a facility signature' : ''} to support a detention claim.`,
      ],
      [
        'POD with legible arrival and departure times',
        terms.requiresFacilitySignature ? 'Facility signature or stamped detention form' : 'Facility in/out record',
      ],
      [
        {
          label: 'Documented wait',
          expression: `${day(stop?.arrival)} arrival ${clock(stop?.arrival)} → departure ${clock(stop?.departure)}`,
        },
      ],
    );
  }

  /* 3. The math. */
  const start = clockStart(terms.clock, stop);
  if (!start.at) {
    return hold(
      meta,
      'detention-no-evidence',
      [`The clock on this rate confirmation starts at ${start.label}, which the POD does not record.`],
      [`POD showing ${start.label}`],
    );
  }

  const freeTimeEndsMs = new Date(start.at).getTime() + terms.freeHours * 3_600_000;
  const freeTimeEnds = new Date(freeTimeEndsMs).toISOString();
  const waitHoursRaw = Math.max(0, hoursBetween(freeTimeEnds, stop.departure));
  const waitHours = ceilToQuarter(waitHoursRaw);
  const grossCents = cents(Math.round(waitHours * terms.hourlyRateCents));
  const cappedCents = terms.maxChargeCents === null ? grossCents : minCents(grossCents, terms.maxChargeCents);
  const allowedCents = minCents(cappedCents, invoice.amountCents);

  const reasons: string[] = [];
  const claimedHours = invoice.quantity;
  const claimedRate = invoice.rateCents;

  if (claimedHours > waitHours) {
    reasons.push(
      `Hours: the POD supports ${waitHours.toFixed(2)} billable hours from the ${start.label} plus ${terms.freeHours} free hours; the invoice claims ${claimedHours.toFixed(2)}.`,
    );
  }
  if (claimedRate !== null && claimedRate > terms.hourlyRateCents) {
    reasons.push(
      `Rate: the rate confirmation sets ${formatUsd(terms.hourlyRateCents)}/hr; the invoice applies ${formatUsd(claimedRate)}/hr.`,
    );
  }
  if (terms.maxChargeCents !== null && grossCents > terms.maxChargeCents) {
    reasons.push(
      `Cap: the rate confirmation caps detention at ${formatUsd(terms.maxChargeCents)} for this load.`,
    );
  }
  if (terms.noticeRequiredBeforeFreeTimeExpires) {
    const notice = pod.stops.flatMap((candidate) => candidate.notes).find((note) =>
      /notif|notice|alert/i.test(note),
    );
    if (!notice) {
      reasons.push(
        'Notice: the rate confirmation requires the broker to be notified before free time expires; the file contains no notice.',
      );
    }
  }

  const math: MathStep[] = [
    {
      label: 'On-site time',
      expression: `${clock(stop.arrival)} arrival → ${clock(stop.departure)} departure = ${hoursBetween(stop.arrival, stop.departure).toFixed(2)} hr`,
    },
    {
      label: 'Clock start',
      expression: `${start.label} ${clock(start.at)} + ${terms.freeHours} hr free time → free time ends ${clock(freeTimeEnds)}`,
    },
    {
      label: 'Billable wait',
      expression: `${freeTimeEnds.slice(11, 16)} → ${clock(stop.departure)} = ${waitHoursRaw.toFixed(2)} hr → ${waitHours.toFixed(2)} hr (billed in quarter hours, rounded up)`,
    },
    {
      label: 'At contract rate',
      expression: `${waitHours.toFixed(2)} hr × ${formatUsd(terms.hourlyRateCents)}/hr`,
      amountCents: grossCents,
    },
  ];
  if (terms.maxChargeCents !== null && grossCents > terms.maxChargeCents) {
    math.push({
      label: 'Contract cap applies',
      expression: `min(${formatUsd(grossCents)}, cap ${formatUsd(terms.maxChargeCents)})`,
      amountCents: terms.maxChargeCents,
    });
  }
  math.push({
    label: 'Allowed',
    expression: formatUsd(allowedCents),
    amountCents: allowedCents,
  });

  if (allowedCents >= invoice.amountCents) {
    return approve(meta, invoice.amountCents, 'Within the rate confirmation’s detention terms.');
  }
  if (allowedCents === ZERO) {
    return dispute(
      meta,
      'detention-clock',
      [
        `The truck left before free time expired, so no detention was earned (${terms.freeHours} hr free from ${start.label}).`,
      ],
      math,
    );
  }

  const primary: RuleId =
    terms.maxChargeCents !== null && grossCents > terms.maxChargeCents
      ? 'detention-cap'
      : claimedHours > waitHours
        ? 'detention-clock'
        : claimedRate !== null && claimedRate > terms.hourlyRateCents
          ? 'detention-rate'
          : 'detention-math';

  return shortPay(meta, allowedCents, primary, reasons, math);
}

function lumperRule(rateCon: RateCon, invoice: InvoiceLine, pod: Pod): LineVerdict {
  const terms = rateCon.accessorials;
  const meta: LineMeta = {
    line: invoice,
    citations: [rateConCitation(terms.clauseText, 'Lumper terms'), invoiceCitation(invoice)],
  };

  if (terms.lumperCapCents === null) {
    return dispute(
      meta,
      'lumper-no-preapproval',
      [
        'The rate confirmation authorises no lumper fee for this load.',
        'Under the accessorial clause, an unauthorised charge is not payable.',
      ],
      [{ label: 'Allowed', expression: formatUsd(ZERO), amountCents: ZERO }],
    );
  }

  if (terms.lumperRequiresReceipt && !pod.lumperReceiptAttached) {
    return hold(
      meta,
      'lumper-no-receipt',
      [
        `The rate confirmation reimburses lumpers up to ${formatUsd(terms.lumperCapCents)} only against a receipt.`,
        'No lumper receipt is attached to the POD or the invoice.',
      ],
      ['Lumper receipt showing facility, date and amount'],
      [
        {
          label: 'Reimbursable',
          expression: `receipt required · cap ${formatUsd(terms.lumperCapCents)}`,
          amountCents: terms.lumperCapCents,
        },
      ],
    );
  }

  if (invoice.amountCents > terms.lumperCapCents) {
    return shortPay(
      meta,
      terms.lumperCapCents,
      'lumper-cap',
      [`Lumper invoiced at ${formatUsd(invoice.amountCents)} against a pre-approved cap of ${formatUsd(terms.lumperCapCents)}.`],
      [
        {
          label: 'Pre-approved cap',
          expression: `min(${formatUsd(invoice.amountCents)}, ${formatUsd(terms.lumperCapCents)})`,
          amountCents: terms.lumperCapCents,
        },
      ],
    );
  }

  return approve(meta, invoice.amountCents, 'Receipted and within the pre-approved cap.');
}

function liftgateRule(rateCon: RateCon, invoice: InvoiceLine, pod: Pod): LineVerdict {
  const terms = rateCon.accessorials;
  const meta: LineMeta = {
    line: invoice,
    citations: [rateConCitation(terms.clauseText, 'Liftgate / accessorial terms'), invoiceCitation(invoice)],
  };

  if (!terms.liftgateAuthorized) {
    const delivery = pod.stops.find((stop) => stop.type === 'delivery');
    if (delivery) meta.citations.push(podTimeline(delivery));
    return dispute(
      meta,
      'liftgate-unauthorized',
      [
        'The rate confirmation does not authorise a liftgate for this load.',
        'The delivery was to a dock-level facility; no liftgate instruction appears on the rate confirmation or the POD.',
      ],
      [{ label: 'Allowed', expression: formatUsd(ZERO), amountCents: ZERO }],
    );
  }
  return approve(meta, invoice.amountCents, 'Liftgate authorised on the rate confirmation.');
}

function tonuRule(rateCon: RateCon, invoice: InvoiceLine, pod: Pod): LineVerdict {
  const terms = rateCon.accessorials;
  const delivered = pod.signed || Boolean(pod.deliveredOn);
  const meta: LineMeta = {
    line: invoice,
    citations: [rateConCitation(terms.clauseText, 'TONU terms'), invoiceCitation(invoice)],
  };
  if (delivered) {
    meta.citations.push({
      document: 'pod',
      field: 'Signed proof of delivery',
      quote: `Delivered ${day(pod.deliveredOn)}${pod.signerName ? `, signed by ${pod.signerName}` : ''}`,
    });
    return dispute(
      meta,
      'tonu-delivered',
      [
        'A truck-ordered-not-used fee applies only when the load is cancelled after dispatch.',
        'This load was picked up and delivered; the POD is signed.',
      ],
      [{ label: 'Allowed', expression: formatUsd(ZERO), amountCents: ZERO }],
    );
  }
  if (terms.tonuCents === null) {
    return dispute(meta, 'tonu-not-agreed', ['The rate confirmation sets no TONU amount for this load.'], [
      { label: 'Allowed', expression: formatUsd(ZERO), amountCents: ZERO },
    ]);
  }
  return approve(meta, minCents(invoice.amountCents, terms.tonuCents), 'Within the TONU amount on the rate confirmation.');
}

function fuelRule(rateCon: RateCon, invoice: InvoiceLine): LineVerdict {
  const meta: LineMeta = {
    line: invoice,
    citations: [rateConCitation(rateCon.accessorials.clauseText.replace(/^/, ''), 'Rate terms — fuel'), invoiceCitation(invoice)],
  };
  if (rateCon.fuelIncluded) {
    return dispute(
      meta,
      'fuel-included',
      [
        `The rate confirmation quotes ${formatUsd(rateCon.linehaulCents)} all-in with fuel included.`,
        'The carrier has added a separate fuel surcharge on top of an all-in rate.',
      ],
      [{ label: 'Allowed', expression: formatUsd(ZERO), amountCents: ZERO }],
    );
  }
  const expected = rateCon.fuelCents ?? ZERO;
  if (invoice.amountCents > expected) {
    return shortPay(
      meta,
      expected,
      'fuel-mismatch',
      [`Fuel surcharge invoiced at ${formatUsd(invoice.amountCents)} against ${formatUsd(expected)} on the rate confirmation.`],
      [{ label: 'Rate confirmation fuel', expression: formatUsd(expected), amountCents: expected }],
    );
  }
  return approve(meta, invoice.amountCents);
}

function linehaulRule(rateCon: RateCon, invoice: InvoiceLine): LineVerdict {
  const meta: LineMeta = {
    line: invoice,
    citations: [rateConCitation(`Linehaul ${formatUsd(rateCon.linehaulCents)}${rateCon.fuelIncluded ? ' all-in (fuel included)' : ''}`, 'Linehaul'), invoiceCitation(invoice)],
  };
  if (invoice.amountCents > rateCon.linehaulCents) {
    return shortPay(
      meta,
      rateCon.linehaulCents,
      'linehaul-mismatch',
      [`Linehaul invoiced at ${formatUsd(invoice.amountCents)} against ${formatUsd(rateCon.linehaulCents)} on the rate confirmation.`],
      [
        {
          label: 'Agreed linehaul',
          expression: formatUsd(rateCon.linehaulCents),
          amountCents: rateCon.linehaulCents,
        },
      ],
    );
  }
  return approve(meta, invoice.amountCents, 'Matches the agreed linehaul.');
}

function extraStopRule(rateCon: RateCon, invoice: InvoiceLine): LineVerdict {
  const meta: LineMeta = {
    line: invoice,
    citations: [rateConCitation(rateCon.accessorials.clauseText), invoiceCitation(invoice)],
  };
  const agreed = rateCon.accessorials.extraStopCents;
  if (agreed === null) {
    return dispute(meta, 'accessorial-not-agreed', ['The rate confirmation lists no extra stop for this load.'], [
      { label: 'Allowed', expression: formatUsd(ZERO), amountCents: ZERO },
    ]);
  }
  if (invoice.amountCents > agreed) {
    return shortPay(meta, agreed, 'accessorial-not-agreed', [
      `Extra stop invoiced at ${formatUsd(invoice.amountCents)} against ${formatUsd(agreed)} on the rate confirmation.`,
    ], [{ label: 'Agreed', expression: formatUsd(agreed), amountCents: agreed }]);
  }
  return approve(meta, invoice.amountCents);
}

function adjudicateLine(rateCon: RateCon, invoice: InvoiceLine, pod: Pod): LineVerdict {
  switch (invoice.kind) {
    case 'linehaul':
      return linehaulRule(rateCon, invoice);
    case 'fuel':
      return fuelRule(rateCon, invoice);
    case 'detention':
      return detentionRule(rateCon, invoice, pod);
    case 'lumper':
      return lumperRule(rateCon, invoice, pod);
    case 'liftgate':
      return liftgateRule(rateCon, invoice, pod);
    case 'tonu':
      return tonuRule(rateCon, invoice, pod);
    case 'extraStop':
      return extraStopRule(rateCon, invoice);
    case 'layover':
    case 'residential':
    case 'unknown': {
      const meta: LineMeta = {
        line: invoice,
        citations: [rateConCitation(rateCon.accessorials.clauseText), invoiceCitation(invoice)],
      };
      return dispute(
        meta,
        'accessorial-not-agreed',
        [
          `“${invoice.rawDescription}” does not appear on the rate confirmation.`,
          'Under the accessorial clause, charges without written pre-approval are not payable.',
        ],
        [{ label: 'Allowed', expression: formatUsd(ZERO), amountCents: ZERO }],
      );
    }
  }
}

/* ------------------------------------------------------------------ */
/* Duplicate detection                                                 */
/* ------------------------------------------------------------------ */

function duplicateOf(invoice: Invoice, prior: readonly Invoice[]): Invoice | undefined {
  return prior.find(
    (candidate) =>
      candidate.loadNumber === invoice.loadNumber &&
      candidate.invoiceNumber !== invoice.invoiceNumber &&
      candidate.totalCents === invoice.totalCents,
  );
}

/* ------------------------------------------------------------------ */
/* The module                                                          */
/* ------------------------------------------------------------------ */

/**
 * Three-way match: rate confirmation + carrier invoice + proof of delivery.
 *
 * Pure. No I/O, no clock, no randomness, no model. Every dollar decision
 * is reproducible from these three documents, and every non-approval cites
 * the exact clause or timestamp that produced it.
 */
export function matchLoad(input: MatchInput): LoadAudit {
  const { rateCon, invoice, pod } = input;
  const prior = input.priorInvoices ?? [];
  const duplicate = duplicateOf(invoice, prior);

  const lines: LineVerdict[] = duplicate
    ? invoice.lines.map((line) =>
        dispute(
          {
            line,
            citations: [
              {
                document: 'invoice',
                field: 'Duplicate submission',
                quote: `Invoice ${invoice.invoiceNumber} (${invoice.invoiceDate}) repeats ${duplicate.invoiceNumber} (${duplicate.invoiceDate}) for load ${invoice.loadNumber} at ${formatUsd(invoice.totalCents)}.`,
              },
              invoiceCitation(line),
            ],
          },
          'duplicate-invoice',
          [
            `This invoice duplicates ${duplicate.invoiceNumber}, previously submitted for the same load and the same total.`,
            'The original has already entered the payment run; the second submission is payable at $0.',
          ],
          [{ label: 'Allowed', expression: formatUsd(ZERO), amountCents: ZERO }],
        ),
      )
    : invoice.lines.map((line) => adjudicateLine(rateCon, line, pod));

  const invoicedCents = sum(lines.map((line) => line.invoicedCents));
  const approvedCents = sum(
    lines.map((line) => (line.status === 'approve' || line.status === 'shortPay' ? line.allowedCents : ZERO)),
  );
  const recoverableCents = sum(
    lines.map((line) =>
      line.status === 'shortPay' || line.status === 'dispute' ? line.varianceCents : ZERO,
    ),
  );
  const heldCents = sum(lines.map((line) => (line.status === 'needsEvidence' ? line.heldCents : ZERO)));

  const verdict: LoadVerdict =
    recoverableCents > ZERO ? 'recoverable' : heldCents > ZERO ? 'review' : 'clean';

  return {
    loadNumber: invoice.loadNumber,
    carrierName: invoice.carrierName,
    invoiceNumber: invoice.invoiceNumber,
    invoiceDate: invoice.invoiceDate,
    verdict,
    lines,
    totals: {
      invoicedCents,
      approvedCents,
      recoverableCents,
      heldCents,
      atRiskCents: cents(recoverableCents + heldCents),
    },
    documents: {
      rateCon: rateCon.documentPath,
      invoice: invoice.documentPath,
      pod: pod.documentPath,
    },
  };
}

/** Exported for tests and the eval harness: the four states must partition every dollar. */
export function partitionHolds(audit: LoadAudit): boolean {
  return audit.lines.every((line) => {
    if (line.status === 'approve') return line.allowedCents === line.invoicedCents;
    if (line.status === 'shortPay')
      return line.allowedCents + line.varianceCents === line.invoicedCents;
    if (line.status === 'dispute') return line.varianceCents === line.invoicedCents;
    return line.heldCents === line.invoicedCents;
  });
}

export { maxCents, minCents };

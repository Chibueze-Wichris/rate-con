import { formatUsd } from './money';
import type { Citation, LineVerdict, LoadAudit, Party } from './domain';

export type DisputeDraft = {
  readonly subject: string;
  readonly body: string;
  readonly amountDisputedCents: number;
  readonly kind: 'short-pay' | 'document-request';
};

function longDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleDateString('en-US', {
    month: 'long',
    day: 'numeric',
    year: 'numeric',
    timeZone: 'UTC',
  });
}

function citationLine(citation: Citation): string {
  const label =
    citation.document === 'rate-con'
      ? 'Rate confirmation'
      : citation.document === 'invoice'
        ? 'Invoice'
        : 'POD';
  return `      ${label} — ${citation.field}: “${citation.quote}”`;
}

function lineBlock(line: LineVerdict, index: number): string {
  const heading = `${index + 1}. ${line.description}`;
  const money =
    line.status === 'approve'
      ? `   Invoiced ${formatUsd(line.invoicedCents)} — approved in full.`
      : line.status === 'shortPay'
        ? `   Invoiced ${formatUsd(line.invoicedCents)} · approved ${formatUsd(line.allowedCents)} · short-paid ${formatUsd(line.varianceCents)}`
        : line.status === 'dispute'
          ? `   Invoiced ${formatUsd(line.invoicedCents)} · approved $0.00 · disputed ${formatUsd(line.varianceCents)}`
          : `   Invoiced ${formatUsd(line.invoicedCents)} · held ${formatUsd(line.heldCents)} pending documentation`;

  const parts = [heading, money];

  if (line.status !== 'approve') {
    parts.push('');
    parts.push('   Why:');
    for (const reason of line.reasons) parts.push(`     · ${reason}`);
  }

  if (line.status === 'needsEvidence') {
    parts.push('');
    parts.push('   Needed to release payment:');
    for (const item of line.missing) parts.push(`     · ${item}`);
  }

  if (line.status !== 'approve' && line.math.length > 0) {
    parts.push('');
    parts.push('   The math:');
    for (const step of line.math) {
      parts.push(
        `     ${step.label}: ${step.expression}${step.amountCents !== undefined ? ` → ${formatUsd(step.amountCents)}` : ''}`,
      );
    }
  }

  parts.push('');
  parts.push('   Sources:');
  for (const citation of line.citations) parts.push(citationLine(citation));

  return parts.join('\n');
}

/**
 * Deterministic dispute drafting. No model touches this text: it is assembled
 * from the audit's own citations so the letter can never claim something the
 * documents do not support.
 */
export function draftDispute(
  audit: LoadAudit,
  context: { broker: Party; carrierEmail?: string; today?: string },
): DisputeDraft {
  const flagged = audit.lines.filter((line) => line.status !== 'approve');
  const amount = audit.totals.atRiskCents;
  const isDocumentRequest = flagged.every((line) => line.status === 'needsEvidence');

  const subject = isDocumentRequest
    ? `Load ${audit.loadNumber} / invoice ${audit.invoiceNumber} — ${formatUsd(amount)} held pending documentation`
    : `Load ${audit.loadNumber} / invoice ${audit.invoiceNumber} — approved ${formatUsd(audit.totals.approvedCents)}, ${formatUsd(audit.totals.recoverableCents)} to be credited`;

  const greetingName = audit.carrierName;
  const header = [
    `Hi ${greetingName} accounts receivable,`,
    '',
    isDocumentRequest
      ? `We have audited invoice ${audit.invoiceNumber} dated ${longDate(audit.invoiceDate)} against rate confirmation ${audit.loadNumber} and the signed proof of delivery. We have approved ${formatUsd(audit.totals.approvedCents)} and are holding ${formatUsd(amount)} pending documentation.`
      : `We have audited invoice ${audit.invoiceNumber} dated ${longDate(audit.invoiceDate)} against rate confirmation ${audit.loadNumber} and the signed proof of delivery. We have approved ${formatUsd(audit.totals.approvedCents)} and are requesting a credit of ${formatUsd(audit.totals.recoverableCents)}.`,
    '',
    isDocumentRequest
      ? 'The following lines are held rather than disputed. Send the missing documents and we will release payment on the next run.'
      : 'The following lines are short-paid against the terms of the rate confirmation.',
    '',
  ].join('\n');

  const blocks = flagged.map((line, index) => lineBlock(line, index)).join('\n');

  const footer = [
    '',
    isDocumentRequest
      ? 'If any of the above is already on file, reply with the document and we will re-audit the same day.'
      : `The approved amount of ${formatUsd(audit.totals.approvedCents)} will be scheduled on the next payment run. If you believe a short-paid line is supported by documentation we do not have, send it within ten business days and we will re-audit and pay any amount we got wrong.`,
    '',
    'This review is based only on the rate confirmation, the invoice and the proof of delivery for this load. Every figure above is reproducible from those three documents.',
    '',
    'Regards,',
    `${context.broker.contactName ?? 'Accounts Payable'}`,
    `${context.broker.name} · MC ${context.broker.mcNumber}`,
    context.broker.email ?? '',
    '',
    '— Draft prepared by MarginGuard. A human reviews and sends this. Nothing is sent automatically.',
  ]
    .filter((line) => line !== undefined)
    .join('\n');

  return {
    subject,
    body: `${header}${blocks}${footer}`,
    amountDisputedCents: amount,
    kind: isDocumentRequest ? 'document-request' : 'short-pay',
  };
}

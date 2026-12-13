import { NextResponse } from 'next/server';

import { userForInboundAddress } from '@/lib/auth/inbound';
import { logEvent, markSlackPosted, recordIntake, recordWatchNotes, upsertCard } from '@/lib/cards';
import { databaseUrl } from '@/lib/db';
import { extractDocuments, ExtractionUnavailable } from '@/lib/extract';
import { inboundDomain } from '@/lib/integrations';
import { matchLoad } from '@/lib/match';
import { attachmentBytes, parseInboundEvent, verifyResendSignature } from '@/lib/resend';
import { deliverCard } from '@/lib/slack';
import { watchSeeds } from '@/lib/watch';

export const runtime = 'nodejs';
export const maxDuration = 60;

function fail(status: number, error: string, detail?: string) {
  return NextResponse.json({ ok: false, error, detail }, { status });
}

/**
 * The forwarding address. Resend posts here; we verify the signature, resolve
 * the tenant from the recipient address, read the documents, run the match and
 * post the card. Every branch writes an intake row, so a silent failure is
 * visible on /inbox.
 */
export async function POST(request: Request) {
  if (!databaseUrl()) return fail(503, 'DATABASE_URL is not set');
  const secret = process.env.RESEND_WEBHOOK_SECRET?.trim();
  if (!secret) return fail(503, 'RESEND_WEBHOOK_SECRET is not set');
  if (!process.env.RESEND_API_KEY?.trim()) return fail(503, 'RESEND_API_KEY is not set');
  if (!process.env.GEMINI_API_KEY?.trim()) return fail(503, 'GEMINI_API_KEY is not set');

  const raw = await request.text();
  const signature = verifyResendSignature(raw, request.headers, secret);
  if (!signature.ok) return fail(401, 'signature rejected', signature.reason);

  let payload: unknown;
  try {
    payload = JSON.parse(raw);
  } catch {
    return fail(400, 'body is not JSON');
  }

  const email = parseInboundEvent(payload);
  if (!email) return fail(400, 'unrecognised webhook payload');

  const address = email.to.find((entry) => entry.endsWith(`@${inboundDomain()}`)) ?? email.to[0] ?? '';
  const user = await userForInboundAddress(address);

  if (!user) {
    await recordIntake({
      userId: null,
      providerId: email.emailId,
      fromAddress: email.from,
      subject: email.subject,
      attachments: email.attachments.length,
      status: 'rejected',
      detail: `No account for ${address || 'an empty recipient'}`,
    });
    return NextResponse.json({ ok: false, error: 'unknown recipient' }, { status: 202 });
  }

  if (email.attachments.length === 0) {
    await recordIntake({
      userId: user.id,
      providerId: email.emailId,
      fromAddress: email.from,
      subject: email.subject,
      attachments: 0,
      status: 'rejected',
      detail: 'No attachments',
    });
    return NextResponse.json({ ok: false, error: 'no attachments' }, { status: 202 });
  }

  const attachments = [];
  for (const attachment of email.attachments) {
    const file = await attachmentBytes(attachment);
    if (file) attachments.push(file);
  }
  if (attachments.length === 0) {
    await recordIntake({
      userId: user.id,
      providerId: email.emailId,
      fromAddress: email.from,
      subject: email.subject,
      attachments: email.attachments.length,
      status: 'failed',
      detail: 'Attachments could not be downloaded',
    });
    return fail(502, 'attachment download failed');
  }

  let extracted;
  try {
    extracted = await extractDocuments(attachments, email.text);
  } catch (error) {
    const detail = error instanceof ExtractionUnavailable ? error.message : 'extraction failed';
    await recordIntake({
      userId: user.id,
      providerId: email.emailId,
      fromAddress: email.from,
      subject: email.subject,
      attachments: attachments.length,
      status: 'failed',
      detail: detail.slice(0, 400),
    });
    return fail(502, 'extraction unavailable', detail);
  }

  const adapter = {
    rateCon: { ...extracted.rateCon, documentPath: '#', loadNumber: extracted.rateCon.loadNumber },
    invoice: { ...extracted.invoice, documentPath: '#' },
    pod: { ...extracted.pod, documentPath: '#' },
  };

  const audit = matchLoad({ ...adapter, priorInvoices: [] });
  const lane = {
    carrier: extracted.rateCon.carrier.name,
    origin: extracted.rateCon.stops[0]
      ? `${extracted.rateCon.stops[0].city}, ${extracted.rateCon.stops[0].state}`
      : '',
    dest: extracted.rateCon.stops.at(-1)
      ? `${extracted.rateCon.stops.at(-1)?.city}, ${extracted.rateCon.stops.at(-1)?.state}`
      : '',
  };

  const { card, created } = await upsertCard({
    userId: user.id,
    loadNumber: audit.loadNumber,
    carrier: lane.carrier,
    origin: lane.origin || null,
    dest: lane.dest || null,
    invoiceCents: audit.totals.invoicedCents,
    atRiskCents: audit.totals.atRiskCents,
    verdict: audit.verdict,
    payload: { audit },
  });

  if (created) {
    await logEvent({
      cardId: card.id,
      actor: null,
      action: 'caught',
      note: `read by ${extracted.model}${extracted.warnings.length ? ` · ${extracted.warnings.join('; ')}` : ''}`,
    });
    await recordWatchNotes(user.id, watchSeeds(audit, { ...lane }, 'caught'));
  }

  const delivery = await deliverCard(card, process.env.NEXT_PUBLIC_SITE_URL ?? 'https://marginguard-ruby.vercel.app');
  if (delivery.ok) await markSlackPosted(card.id);

  await recordIntake({
    userId: user.id,
    providerId: email.emailId,
    fromAddress: email.from,
    subject: email.subject,
    attachments: attachments.length,
    status: 'matched',
    detail: `${created ? 'card created' : 'card already existed'} · posted to ${delivery.transport}`,
    cardId: card.id,
  });

  return NextResponse.json({ ok: true, card: card.loadNumber, created, delivery: delivery.transport, posted: delivery.ok });
}

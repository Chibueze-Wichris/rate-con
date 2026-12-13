import Link from 'next/link';
import { notFound } from 'next/navigation';

import { decideCardAction, sendCardToChatAction } from '@/app/actions/cards';
import { Footer, Nav, StatusChip, VerdictChip } from '@/components/chrome';
import { DisputeDraft } from '@/components/dispute-draft';
import { PrintButton } from '@/components/print-button';
import { requireAccess } from '@/lib/auth/guards';
import { cardEvents, getCard } from '@/lib/cards';
import { findLoad } from '@/lib/corpus';
import { draftDispute } from '@/lib/dispute';
import { cents, formatUsd, ZERO } from '@/lib/money';
import { kindLabel } from '@/lib/summary';
import { laneLabel, watchLabel } from '@/lib/watch';

export const metadata = { title: 'Card · MarginGuard' };

const DECISIONS = [
  { action: 'approved', label: 'Approve to pay', className: 'btn btn-primary', help: 'The charge survives the match.' },
  { action: 'short_paid', label: 'Short-pay', className: 'btn btn-accent', help: 'Pay the allowed part, credit the rest.' },
  { action: 'disputed', label: 'Dispute', className: 'btn btn-ghost', help: 'Nothing here is payable as billed.' },
  { action: 'held', label: 'Hold for evidence', className: 'btn btn-ghost', help: 'The paperwork cannot settle it yet.' },
] as const;

export default async function CardPage({
  params,
  searchParams,
}: {
  params: Promise<{ loadNumber: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { loadNumber } = await params;
  const query = await searchParams;
  const viewer = await requireAccess(`/cards/${loadNumber}`);

  const card = await getCard(viewer.user.id, loadNumber);
  if (!card) notFound();

  const audit = card.payload.audit;
  const load = findLoad(loadNumber);
  const events = await cardEvents(card.id);
  const draft = draftDispute(audit, {
    broker: load?.rateCon.broker ?? { name: 'Northbridge Freight Solutions LLC', mcNumber: 'MC-118420' },
  });

  const flagged = audit.lines.filter((line) => line.status !== 'approve');
  const delivery = typeof query.delivery === 'string' ? query.delivery : null;
  const decided = typeof query.decided === 'string' ? query.decided : null;
  const errorParam = typeof query.error === 'string' ? query.error : null;

  return (
    <>
      <Nav active="/queue" />
      <main>
        <section className="page-head">
          <div className="shell">
            <div className="breadcrumb">
              <Link href="/queue">Queue</Link> <span>/</span> <span>{loadNumber}</span>
            </div>

            <div className="load-head">
              <div>
                <div style={{ display: 'flex', gap: 10, alignItems: 'center', marginBottom: 8 }}>
                  <VerdictChip verdict={audit.verdict} />
                  <span className="tiny muted mono">invoice {audit.invoiceNumber}</span>
                  {!card.userId && <span className="chip chip-plain">demo tenant</span>}
                </div>
                <h1 className="load-title">{card.carrier}</h1>
                <div className="load-meta">
                  <span className="mono">{loadNumber}</span>
                  <span>{laneLabel(card)}</span>
                  <span>{card.payload.audit.lines.length} invoice lines · {flagged.length} flagged</span>
                </div>
              </div>

              <div style={{ textAlign: 'right' }}>
                <div className="tiny muted" style={{ letterSpacing: '0.12em', textTransform: 'uppercase' }}>
                  At risk on this load
                </div>
                <div
                  className="mono"
                  style={{
                    fontSize: 38,
                    letterSpacing: '-0.03em',
                    color: card.atRiskCents > 0 ? 'var(--risk)' : 'var(--ok)',
                    lineHeight: 1.1,
                  }}
                >
                  {formatUsd(cents(card.atRiskCents))}
                </div>
                <div className="tiny muted">
                  of {formatUsd(cents(card.invoiceCents))} invoiced · {formatUsd(audit.totals.approvedCents)} approved
                </div>
                <div style={{ marginTop: 10 }}>
                  <PrintButton label="Save packet as PDF" />
                </div>
              </div>
            </div>

            {decided && (
              <div className="notice notice-ok" style={{ marginTop: 20 }}>
                <strong>Recorded: {decided.replace('_', '-')}.</strong>
                <div>The watch note for this carrier and lane has been updated. The draft below is unchanged — you still send it.</div>
              </div>
            )}
            {delivery === 'sent' && (
              <div className="notice notice-ok" style={{ marginTop: 20 }}>
                <strong>Card delivered to chat.</strong>
                <div>Slack or Teams accepted the payload. AP can decide from there.</div>
              </div>
            )}
            {delivery && delivery !== 'sent' && (
              <div className="notice notice-error" style={{ marginTop: 20 }}>
                <strong>Delivery failed.</strong>
                <div className="mono small" style={{ marginTop: 4 }}>{delivery}</div>
                <div style={{ marginTop: 6 }}>
                  Fix the webhook on <Link href="/setup">setup</Link>. This build will not pretend the message landed.
                </div>
              </div>
            )}
            {errorParam === 'already-decided' && (
              <div className="notice notice-warn" style={{ marginTop: 20 }}>
                <strong>This card already has a decision.</strong>
                <div>Cards close once. Reopen is a deliberate operation we have not built — undo it in the notes instead.</div>
              </div>
            )}
          </div>
        </section>

        <section className="section" style={{ paddingTop: 30 }}>
          <div className="shell">
            <div className="decision">
              <div>
                <div className="kicker">The decision</div>
                <h2 style={{ fontSize: 22 }}>What does AP do with this invoice?</h2>
                <p className="small muted" style={{ maxWidth: '58ch' }}>
                  Whichever you pick is written to the card, the audit trail and the lane watch note. Waiving a charge
                  is data too: it teaches the account that this carrier&apos;s rate con really does allow it.
                </p>
              </div>
              <div className="decision-actions">
                {DECISIONS.map((option) => (
                  <form action={decideCardAction} key={option.action}>
                    <input type="hidden" name="cardId" value={card.id} />
                    <input type="hidden" name="loadNumber" value={card.loadNumber} />
                    <input type="hidden" name="action" value={option.action} />
                    <button className={option.className} type="submit" disabled={card.status !== 'open'} title={option.help}>
                      {option.label}
                    </button>
                  </form>
                ))}
                <form action={sendCardToChatAction}>
                  <input type="hidden" name="loadNumber" value={card.loadNumber} />
                  <button className="btn btn-ghost" type="submit">
                    Send card to Slack / Teams
                  </button>
                </form>
              </div>
            </div>
          </div>
        </section>

        <section className="section" style={{ paddingTop: 0 }}>
          <div className="shell">
            <div className="kicker">Line by line</div>
            <h2 style={{ fontSize: 22, marginBottom: 4 }}>Four verdicts, one per charge</h2>
            <p className="small muted" style={{ marginBottom: 18 }}>
              Approved means it survives the match. Short-pay means part of it survives. Dispute means nothing does.
              Hold means the paperwork cannot settle it either way.
            </p>

            {audit.lines.map((line) => (
              <div className="verdict-card" key={line.lineNo}>
                <div className="verdict-head">
                  <div>
                    <div style={{ display: 'flex', gap: 10, alignItems: 'center', marginBottom: 4 }}>
                      <StatusChip status={line.status} />
                      <span className="tiny muted">{kindLabel(line.kind)}</span>
                    </div>
                    <div className="what">{line.description}</div>
                  </div>
                  <div style={{ textAlign: 'right' }}>
                    <div className="amt">{formatUsd(line.invoicedCents)} invoiced</div>
                    <div className="tiny muted mono">
                      {line.status === 'approve' && 'approved in full'}
                      {line.status === 'shortPay' &&
                        `${formatUsd(line.allowedCents)} approved · ${formatUsd(line.varianceCents)} short-paid`}
                      {line.status === 'dispute' && `$0 approved · ${formatUsd(line.varianceCents)} disputed`}
                      {line.status === 'needsEvidence' && `${formatUsd(line.heldCents)} held`}
                    </div>
                  </div>
                </div>

                <div className="verdict-body">
                  <div>
                    {line.status !== 'approve' && (
                      <>
                        <div className="block-label">Why</div>
                        <ul className="reasons">
                          {line.reasons.map((reason) => (
                            <li key={reason}>{reason}</li>
                          ))}
                        </ul>
                      </>
                    )}
                    {line.status === 'needsEvidence' && (
                      <>
                        <div className="block-label" style={{ marginTop: 16 }}>Needed to release payment</div>
                        <ul className="reasons">
                          {line.missing.map((item) => (
                            <li key={item}>{item}</li>
                          ))}
                        </ul>
                      </>
                    )}
                    {line.status === 'approve' && (
                      <p className="small muted" style={{ margin: 0 }}>
                        {line.note ?? 'Matches the rate confirmation within tolerance.'}
                      </p>
                    )}
                  </div>

                  <div>
                    {'math' in line && line.math.length > 0 && (
                      <>
                        <div className="block-label">The arithmetic</div>
                        <div className="math">
                          {line.math.map((step) => (
                            <div className="row" key={step.label}>
                              <span>{step.label}</span>
                              <span>
                                {step.expression}
                                {step.amountCents !== undefined ? ` → ${formatUsd(step.amountCents)}` : ''}
                              </span>
                            </div>
                          ))}
                        </div>
                      </>
                    )}
                    <div className="block-label" style={{ marginTop: 16 }}>Sources</div>
                    <div className="cites">
                      {line.citations.map((citation, index) => (
                        <div className="cite" key={`${citation.document}-${index}`}>
                          <span className="src">
                            {citation.document === 'rate-con'
                              ? 'Rate confirmation'
                              : citation.document === 'invoice'
                                ? 'Invoice'
                                : 'POD'}{' '}
                            · {citation.field}
                          </span>
                          &ldquo;{citation.quote}&rdquo;
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            ))}

            {card.atRiskCents > 0 ? (
              <DisputeDraft subject={draft.subject} body={draft.body} loadNumber={loadNumber} />
            ) : (
              <div className="note-box" style={{ marginTop: 28 }}>
                <strong>No dispute needed.</strong>
                Every line on this load survives the match. It is approved for payment in full.
              </div>
            )}
          </div>
        </section>

        {load && (
          <section className="section" style={{ paddingTop: 0 }}>
            <div className="shell">
              <div className="kicker">The three documents</div>
              <h2 style={{ fontSize: 22, marginBottom: 6 }}>What the match read</h2>
              <div className="docs">
                <div className="doc">
                  <div className="kind">Rate confirmation · rev {load.rateCon.revision}</div>
                  <div className="name">/documents/{loadNumber}/rate-confirmation.pdf</div>
                  <div className="quote">&ldquo;{load.rateCon.accessorials.detention?.clauseText ?? load.rateCon.accessorials.clauseText}&rdquo;</div>
                  <a className="open" href={load.rateCon.documentPath} target="_blank" rel="noreferrer">
                    Open the PDF ↗
                  </a>
                </div>
                <div className="doc">
                  <div className="kind">Carrier invoice · {load.invoice.invoiceDate}</div>
                  <div className="name">{load.invoice.invoiceNumber} · {formatUsd(load.invoice.totalCents)}</div>
                  <div className="quote">
                    {load.invoice.lines.map((line) => (
                      <div key={line.lineNo} style={{ display: 'flex', justifyContent: 'space-between', gap: 10 }}>
                        <span>{line.rawDescription}</span>
                        <span className="mono">{formatUsd(line.amountCents)}</span>
                      </div>
                    ))}
                  </div>
                  <a className="open" href={load.invoice.documentPath} target="_blank" rel="noreferrer">
                    Open the PDF ↗
                  </a>
                </div>
                <div className="doc">
                  <div className="kind">Proof of delivery · signed {load.pod.signed ? 'yes' : 'no'}</div>
                  <div className="name">{load.pod.signerName ?? 'No signature'}</div>
                  <div className="quote mono" style={{ fontSize: 12 }}>
                    {load.pod.stops.map((stop) => (
                      <div key={`${stop.type}-${stop.facility}`}>
                        {stop.type} · in {stop.checkIn?.slice(11, 16) ?? '—'} · out {stop.departure?.slice(11, 16) ?? '—'}
                      </div>
                    ))}
                  </div>
                  <a className="open" href={load.pod.documentPath} target="_blank" rel="noreferrer">
                    Open the PDF ↗
                  </a>
                </div>
              </div>
            </div>
          </section>
        )}

        <section className="section" style={{ paddingTop: 0, borderBottom: 0 }}>
          <div className="shell">
            <div className="kicker">Audit trail</div>
            <h2 style={{ fontSize: 22, marginBottom: 12 }}>What happened to this card</h2>
            <div className="timeline">
              {events.length === 0 && <p className="small muted">No events recorded yet.</p>}
              {events.map((event, index) => (
                <div className="timeline-row" key={`${event.action}-${index}`}>
                  <span className="mono tiny">{event.created_at.toISOString().replace('T', ' ').slice(0, 16)}</span>
                  <span style={{ fontWeight: 550 }}>{event.action.replace('_', ' ')}</span>
                  <span className="small muted">{event.email ?? 'system'}{event.note ? ` · ${event.note}` : ''}</span>
                </div>
              ))}
            </div>

            <div className="watch-strip">
              {flagged.length === 0 ? (
                <span className="small muted">Clean load — nothing written to the watch notes.</span>
              ) : (
                flagged.map((line) => (
                  <span className="pill-note" key={line.lineNo}>
                    ✎ {watchLabel(line.kind)} · {card.carrier} · {laneLabel(card)}
                  </span>
                ))
              )}
            </div>

            <div style={{ marginTop: 26, display: 'flex', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap' }}>
              <Link href="/queue" className="btn btn-ghost btn-sm">← All cards</Link>
              <Link href="/watch" className="btn btn-ghost btn-sm">Watch notes</Link>
            </div>
          </div>
        </section>
      </main>
      <Footer />
    </>
  );
}

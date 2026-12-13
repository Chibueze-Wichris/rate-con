import Link from 'next/link';
import { notFound } from 'next/navigation';
import { cookies } from 'next/headers';

import { Footer, Nav, StatusChip, VerdictChip } from '@/components/chrome';
import { DisputeDraft } from '@/components/dispute-draft';
import { PrintButton } from '@/components/print-button';
import { auditLoad, CORPUS, findLoad, FREE_PREVIEW_LOADS } from '@/lib/corpus';
import { draftDispute } from '@/lib/dispute';
import { formatUsd, ZERO } from '@/lib/money';
import { kindLabel } from '@/lib/summary';

export function generateStaticParams() {
  return CORPUS.map((load) => ({ loadNumber: load.loadNumber }));
}

export default async function LoadPage({ params }: { params: Promise<{ loadNumber: string }> }) {
  const { loadNumber } = await params;
  const load = findLoad(loadNumber);
  const audit = auditLoad(loadNumber);
  if (!load || !audit) notFound();

  const cookieStore = await cookies();
  const unlocked = cookieStore.get('mg_pass')?.value === '1';
  const isPreview = (FREE_PREVIEW_LOADS as readonly string[]).includes(loadNumber);

  if (!unlocked && !isPreview) {
    return (
      <>
        <Nav />
        <main>
          <section className="page-head">
            <div className="shell-narrow" style={{ paddingTop: 20 }}>
              <div className="breadcrumb">
                <Link href="/audit">Sample audit</Link> <span>/</span> <span>{loadNumber}</span>
              </div>
              <h1>This evidence packet is locked.</h1>
              <p className="muted" style={{ marginTop: 12 }}>
                Three packets are open on the audit page — a detention overbill, an unauthorised liftgate and a
                duplicate submission. The other seven, including this one, unlock with an email.
              </p>
              <Link href="/audit#unlock" className="btn btn-accent" style={{ marginTop: 12 }}>
                Unlock all ten packets
              </Link>
            </div>
          </section>
        </main>
        <Footer />
      </>
    );
  }

  const draft = draftDispute(audit, {
    broker: load.rateCon.broker,
  });

  const delivery = load.pod.stops.find((stop) => stop.type === 'delivery') ?? load.pod.stops[load.pod.stops.length - 1];
  const position = CORPUS.findIndex((candidate) => candidate.loadNumber === loadNumber);
  const previous = CORPUS[position - 1];
  const next = CORPUS[position + 1];

  const detentionClause = load.rateCon.accessorials.detention?.clauseText ?? load.rateCon.accessorials.clauseText;

  return (
    <>
      <Nav />
      <main>
        <section className="page-head">
          <div className="shell">
            <div className="breadcrumb">
              <Link href="/audit">Sample audit</Link> <span>/</span> <span>{loadNumber}</span>
            </div>

            <div className="load-head">
              <div>
                <div style={{ display: 'flex', gap: 10, alignItems: 'center', marginBottom: 8 }}>
                  <VerdictChip verdict={audit.verdict} />
                  <span className="tiny muted mono">invoice {audit.invoiceNumber}</span>
                </div>
                <h1 className="load-title">{load.rateCon.carrier.name}</h1>
                <div className="load-meta">
                  <span className="mono">{loadNumber}</span>
                  <span>
                    {load.rateCon.stops[0]?.city}, {load.rateCon.stops[0]?.state} →{' '}
                    {load.rateCon.stops[load.rateCon.stops.length - 1]?.city},{' '}
                    {load.rateCon.stops[load.rateCon.stops.length - 1]?.state}
                  </span>
                  <span>
                    rate con rev {load.rateCon.revision} · issued {load.rateCon.issuedOn}
                  </span>
                  <span>BOL {load.invoice.loadNumber === loadNumber ? '' : ''}</span>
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
                    color: audit.totals.atRiskCents > 0 ? 'var(--risk)' : 'var(--ok)',
                    lineHeight: 1.1,
                  }}
                >
                  {formatUsd(audit.totals.atRiskCents)}
                </div>
                <div className="tiny muted">
                  of {formatUsd(audit.totals.invoicedCents)} invoiced · {formatUsd(audit.totals.approvedCents)}{' '}
                  approved
                </div>
                <div style={{ marginTop: 10 }}>
                  <PrintButton label="Save packet as PDF" />
                </div>
              </div>
            </div>
          </div>
        </section>

        <section className="section" style={{ paddingTop: 36 }}>
          <div className="shell">
            <div className="kicker">The three documents</div>
            <h2 style={{ fontSize: 22, marginBottom: 6 }}>What the match read</h2>
            <p className="small muted" style={{ maxWidth: '70ch' }}>
              Every verdict below is derived only from these three documents. Open any of them to check the engine
              against the paper.
            </p>

            <div className="docs">
              <div className="doc">
                <div className="kind">Rate confirmation · rev {load.rateCon.revision}</div>
                <div className="name">/documents/{loadNumber}/rate-confirmation.pdf</div>
                <div className="quote">
                  &ldquo;{detentionClause}&rdquo;
                </div>
                <div className="quote" style={{ borderTop: '1px solid var(--line-2)', paddingTop: 8 }}>
                  Linehaul {formatUsd(load.rateCon.linehaulCents)}{' '}
                  {load.rateCon.fuelIncluded ? 'all-in, fuel included' : `+ fuel ${formatUsd(load.rateCon.fuelCents ?? ZERO)}`}. Net{' '}
                  {load.rateCon.paymentTermsDays} days.
                </div>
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
                  {delivery ? (
                    <>
                      appt {delivery.appointment?.slice(11, 16) ?? '—'} · arr {delivery.arrival?.slice(11, 16) ?? '—'}{' '}
                      · in {delivery.checkIn?.slice(11, 16) ?? '—'} · out {delivery.departure?.slice(11, 16) ?? '—'}
                    </>
                  ) : (
                    'No delivery stop recorded'
                  )}
                </div>
                <div className="quote">
                  {load.pod.stops.flatMap((stop) => stop.notes).slice(0, 3).map((note) => (
                    <div key={note}>· {note}</div>
                  ))}
                </div>
                <a className="open" href={load.pod.documentPath} target="_blank" rel="noreferrer">
                  Open the PDF ↗
                </a>
              </div>
            </div>

            {load.priorInvoices.length > 0 && (
              <div className="doc" style={{ marginTop: 14, borderColor: 'var(--risk)' }}>
                <div className="kind" style={{ color: 'var(--risk)' }}>
                  Earlier submission · already paid
                </div>
                <div className="name">
                  {load.priorInvoices[0]?.invoiceNumber} · {load.priorInvoices[0]?.invoiceDate} ·{' '}
                  {formatUsd(load.priorInvoices[0]?.totalCents ?? ZERO)}
                </div>
                <div className="quote">
                  Same load, same BOL, same total as {load.invoice.invoiceNumber}. The engine compares every invoice
                  against prior submissions for the same carrier before it approves a dollar.
                </div>
                <a className="open" href={load.priorInvoices[0]?.documentPath ?? '#'} target="_blank" rel="noreferrer">
                  Open the paid record ↗
                </a>
              </div>
            )}

            {/* line verdicts */}
            <div style={{ marginTop: 44 }}>
              <div className="kicker">Line by line</div>
              <h2 style={{ fontSize: 22, marginBottom: 4 }}>Four verdicts, one per charge</h2>
              <p className="small muted" style={{ marginBottom: 18 }}>
                Approved means it survives the match. Short-pay means part of it survives. Dispute means nothing
                does. Hold means the paperwork cannot settle it either way.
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
                          <div className="block-label" style={{ marginTop: 16 }}>
                            Needed to release payment
                          </div>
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
                      <div className="block-label" style={{ marginTop: 16 }}>
                        Sources
                      </div>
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
            </div>

            {audit.totals.atRiskCents > 0 ? (
              <DisputeDraft subject={draft.subject} body={draft.body} loadNumber={loadNumber} />
            ) : (
              <div className="note-box" style={{ marginTop: 28 }}>
                <strong>No dispute needed.</strong>
                Every line on this load survives the match against the rate confirmation and the signed POD. It is
                approved for payment in full.
              </div>
            )}

            <div
              style={{
                marginTop: 34,
                display: 'flex',
                justifyContent: 'space-between',
                gap: 16,
                flexWrap: 'wrap',
              }}
            >
              {previous ? (
                <Link href={`/audit/${previous.loadNumber}`} className="btn btn-ghost btn-sm">
                  ← {previous.loadNumber}
                </Link>
              ) : (
                <span />
              )}
              <Link href="/audit" className="btn btn-ghost btn-sm">
                All ten loads
              </Link>
              {next ? (
                <Link href={`/audit/${next.loadNumber}`} className="btn btn-ghost btn-sm">
                  {next.loadNumber} →
                </Link>
              ) : (
                <span />
              )}
            </div>
          </div>
        </section>
      </main>
      <Footer />
    </>
  );
}

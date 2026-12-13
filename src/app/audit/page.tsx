import { cookies } from 'next/headers';

import { Footer, Nav, VerdictChip } from '@/components/chrome';
import { PrintButton } from '@/components/print-button';
import { UnlockGate } from '@/components/unlock-gate';
import { auditCorpus, FREE_PREVIEW_LOADS } from '@/lib/corpus';
import { formatUsd } from '@/lib/money';
import { atRiskOf, findingLabel, summarise } from '@/lib/summary';

export const metadata = {
  title: 'Margin leak audit · 10 loads · MarginGuard',
};

export default async function AuditPage() {
  const cookieStore = await cookies();
  const unlocked = cookieStore.get('mg_pass')?.value === '1';

  const audits = auditCorpus();
  const summary = summarise(audits);
  const freePreview = new Set<string>(FREE_PREVIEW_LOADS);

  const lineFindings = audits
    .flatMap((audit) =>
      audit.lines.filter((line) => line.status !== 'approve').map((line) => ({ audit, line })),
    )
    .sort((a, b) => atRiskOf(b.line) - atRiskOf(a.line));

  const lockedAtRisk = audits
    .filter((audit) => !(unlocked || freePreview.has(audit.loadNumber)))
    .reduce((total, audit) => total + audit.totals.atRiskCents, 0);
  const lockedRecoverable = audits
    .filter((audit) => !(unlocked || freePreview.has(audit.loadNumber)))
    .reduce((total, audit) => total + audit.totals.recoverableCents, 0);
  const lockedHeld = audits
    .filter((audit) => !(unlocked || freePreview.has(audit.loadNumber)))
    .reduce((total, audit) => total + audit.totals.heldCents, 0);

  const bars = summary.byKind.filter((entry) => entry.atRiskCents > 0);
  const maxBar = bars.reduce((max, entry) => Math.max(max, entry.atRiskCents), 1);

  return (
    <>
      <Nav />
      <main>
        <section className="page-head">
          <div className="shell">
            <div className="breadcrumb">
              <a href="/">MarginGuard</a> <span>/</span> <span>Sample audit</span>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', gap: 24, flexWrap: 'wrap' }}>
              <div>
                <h1>Margin leak audit</h1>
                <p className="muted" style={{ marginTop: 8, marginBottom: 0, fontSize: 14.5 }}>
                  Northbridge Freight Solutions LLC · 10 loads delivered 14 Sep – 3 Dec 2026 · audited against rate
                  confirmations and signed PODs
                </p>
              </div>
              <div style={{ textAlign: 'right' }}>
                <div className="tiny muted" style={{ letterSpacing: '0.12em', textTransform: 'uppercase' }}>
                  Sample corpus
                </div>
                <div className="mono" style={{ fontSize: 13, marginTop: 4 }}>
                  10 loads · 31 documents
                </div>
              </div>
            </div>

            <div className="kpis">
              <div className="kpi">
                <div className="l">Invoiced</div>
                <div className="v">{formatUsd(summary.totals.invoicedCents)}</div>
                <div className="s">{summary.audits.length} carrier invoices</div>
              </div>
              <div className="kpi ok">
                <div className="l">Approved to pay</div>
                <div className="v">{formatUsd(summary.totals.approvedCents)}</div>
                <div className="s">matches the rate confirmation</div>
              </div>
              <div className="kpi risk">
                <div className="l">At risk</div>
                <div className="v">{formatUsd(summary.totals.atRiskCents)}</div>
                <div className="s">{formatUsd(summary.totals.recoverableCents)} to be credited</div>
              </div>
              <div className="kpi">
                <div className="l">Held for evidence</div>
                <div className="v">{formatUsd(summary.totals.heldCents)}</div>
                <div className="s">a document is missing</div>
              </div>
            </div>
          </div>
        </section>

        <section className="section" style={{ paddingTop: 44 }}>
          <div className="shell">
            <div className="section-head" style={{ marginBottom: 20 }}>
              <div>
                <div className="kicker">Where the money is</div>
                <h2 style={{ fontSize: 24 }}>At risk by charge type</h2>
              </div>
              <div className="small muted">
                {summary.counts.clean} clean · {summary.counts.recoverable} recoverable · {summary.counts.review}{' '}
                need evidence
              </div>
            </div>

            <div className="bars">
              {bars.map((entry) => (
                <div className="bar-row" key={entry.kind}>
                  <div>{entry.label}</div>
                  <div className="bar-track">
                    <div
                      className={`bar-fill ${entry.kind === 'detention' || entry.kind === 'lumper' ? 'hold' : ''}`}
                      style={{ width: `${Math.max(6, (entry.atRiskCents / maxBar) * 100)}%` }}
                    />
                  </div>
                  <div className="amt">{formatUsd(entry.atRiskCents)}</div>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section className="section" style={{ paddingTop: 0, borderBottom: 0 }}>
          <div className="shell">
            <div className="section-head" style={{ marginBottom: 18 }}>
              <div>
                <div className="kicker">Load by load</div>
                <h2 style={{ fontSize: 24 }}>Ten invoices, four verdicts</h2>
              </div>
              <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                {unlocked ? (
                  <a className="btn btn-ghost btn-sm" href="/api/drafts">
                    Download every draft (.txt)
                  </a>
                ) : (
                  <span className="pill-note">3 of 10 packets unlocked</span>
                )}
                <PrintButton label="Save this audit as PDF" />
              </div>
            </div>

            <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>Load</th>
                  <th>Carrier</th>
                  <th>Verdict</th>
                  <th className="num">Invoiced</th>
                  <th className="num">Approved</th>
                  <th className="num">At risk</th>
                  <th style={{ textAlign: 'right' }}>Evidence packet</th>
                </tr>
              </thead>
              <tbody>
                {audits.map((audit) => {
                  const open = unlocked || freePreview.has(audit.loadNumber);
                  return (
                    <tr key={audit.loadNumber}>
                      <td className="mono" style={{ fontSize: 13 }}>
                        {audit.loadNumber}
                      </td>
                      <td>{audit.carrierName}</td>
                      <td>
                        <VerdictChip verdict={audit.verdict} />
                      </td>
                      <td className="num">{formatUsd(audit.totals.invoicedCents)}</td>
                      <td className="num">{formatUsd(audit.totals.approvedCents)}</td>
                      <td className="num" style={{ color: audit.totals.atRiskCents > 0 ? 'var(--risk)' : undefined }}>
                        {formatUsd(audit.totals.atRiskCents)}
                      </td>
                      <td style={{ textAlign: 'right' }}>
                        {open ? (
                          <a href={`/audit/${audit.loadNumber}`} style={{ color: 'var(--accent)', fontWeight: 600 }}>
                            Open →
                          </a>
                        ) : (
                          <span className="chip chip-plain">Locked</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
            </div>

            {!unlocked && (
              <UnlockGate
                atRisk={formatUsd(lockedAtRisk as never)}
                recoverable={formatUsd(lockedRecoverable as never)}
                held={formatUsd(lockedHeld as never)}
              />
            )}

            <div className="note-box" style={{ marginTop: 28 }}>
              <strong>Read this before you scale the percentage.</strong>
              The ten loads are a test suite, not a survey: one clean load, one detention overbill, one
              unauthorised liftgate, one duplicate submission, one unapproved charge, one fuel surcharge on an
              all-in rate, and four document failures. Real books are messier and the hit rate is lower. What the
              sample proves is that when a charge is wrong, the engine finds it and can prove it — not that a fifth
              of your freight spend is leaking.
            </div>

            <div style={{ marginTop: 30 }}>
              <div className="kicker">The flagged lines</div>
              <h2 style={{ fontSize: 22, marginBottom: 14 }}>{lineFindings.length} lines, with their rule</h2>
              <div className="table-wrap">
              <table className="table">
                <thead>
                  <tr>
                    <th>Load</th>
                    <th>Charge</th>
                    <th>Rule</th>
                    <th className="num">At risk</th>
                    <th style={{ textAlign: 'right' }}></th>
                  </tr>
                </thead>
                <tbody>
                  {lineFindings.map(({ audit, line }) => {
                    const loadNumber = audit.loadNumber;
                    const open = unlocked || freePreview.has(loadNumber);
                    return (
                      <tr key={`${loadNumber}-${line.lineNo}`}>
                        <td className="mono" style={{ fontSize: 12.5 }}>
                          {loadNumber}
                        </td>
                        <td>
                          <div style={{ fontWeight: 550 }}>{findingLabel(line)}</div>
                          <div className="tiny muted">{line.description}</div>
                        </td>
                        <td className="mono" style={{ fontSize: 12 }}>
                          {'rule' in line ? line.rule : '—'}
                        </td>
                        <td className="num">{formatUsd(atRiskOf(line))}</td>
                        <td style={{ textAlign: 'right' }}>
                          {open ? (
                            <a href={`/audit/${loadNumber}`} className="small" style={{ color: 'var(--accent)' }}>
                              Evidence
                            </a>
                          ) : (
                            <span className="chip chip-plain">Locked</span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
              </div>
            </div>
          </div>
        </section>
      </main>
      <Footer />
    </>
  );
}

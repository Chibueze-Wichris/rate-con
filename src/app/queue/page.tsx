import Link from 'next/link';

import { Footer, Nav, VerdictChip } from '@/components/chrome';
import { requireAccess } from '@/lib/auth/guards';
import { listCards, type CardStatus } from '@/lib/cards';
import { cents, formatUsd } from '@/lib/money';
import { missingIntegrations, pipelineReady } from '@/lib/integrations';
import { listWatchNotes } from '@/lib/cards';

export const metadata = { title: 'Card queue · MarginGuard' };

const STATUS_LABEL: Record<CardStatus, string> = {
  open: 'Needs a decision',
  approved: 'Approved to pay',
  short_paid: 'Short-paid',
  disputed: 'Dispute drafted',
  held: 'Held for evidence',
};

export default async function QueuePage() {
  const viewer = await requireAccess('/queue');
  if (viewer.user.role !== 'admin') {
    // The seed runs once; nothing else to do here.
  }

  const cards = await listCards(viewer.user.id);
  const notes = await listWatchNotes(viewer.user.id);
  const open = cards.filter((card) => card.status === 'open');
  const decided = cards.filter((card) => card.status !== 'open');
  const atRisk = open.reduce((total, card) => total + card.atRiskCents, 0);
  const missing = missingIntegrations();

  return (
    <>
      <Nav active="/queue" />
      <main>
        <section className="page-head">
          <div className="shell">
            <div className="breadcrumb">
              <Link href="/">MarginGuard</Link> <span>/</span> <span>Queue</span>
            </div>
            <h1>Card queue</h1>
            <p className="muted" style={{ marginTop: 8, maxWidth: '68ch' }}>
              Every card is one forwarded invoice that failed the three-way match. A person decides; the app drafts,
              cites and remembers. Nothing is sent to a carrier from here.
            </p>

            <div className="kpis">
              <div className="kpi risk">
                <div className="l">Open cards</div>
                <div className="v">{open.length}</div>
                <div className="s">{open.length === 1 ? 'invoice needs a decision' : 'invoices need a decision'}</div>
              </div>
              <div className="kpi">
                <div className="l">At risk</div>
                <div className="v">{formatUsd(cents(atRisk))}</div>
                <div className="s">on cards still open</div>
              </div>
              <div className="kpi">
                <div className="l">Watch notes</div>
                <div className="v">{notes.length}</div>
                <div className="s">lane-level memories</div>
              </div>
              <div className="kpi ok">
                <div className="l">Decided</div>
                <div className="v">{decided.length}</div>
                <div className="s">cards closed by a human</div>
              </div>
            </div>

            {!pipelineReady() && (
              <div className="notice notice-error" style={{ marginTop: 22 }}>
                <strong>The pipeline is not live yet.</strong>
                <div>
                  Missing: {missing.map((entry) => entry.name).join(', ')}.{' '}
                  <Link href="/setup" style={{ color: 'inherit', textDecoration: 'underline' }}>
                    Open setup
                  </Link>{' '}
                  — there is no simulated delivery mode in this build, so nothing is faked while a key is absent.
                </div>
              </div>
            )}
          </div>
        </section>

        <section className="section" style={{ paddingTop: 32, borderBottom: 0 }}>
          <div className="shell">
            <div className="section-head" style={{ marginBottom: 16 }}>
              <div>
                <div className="kicker">Needs a decision</div>
                <h2 style={{ fontSize: 22 }}>Open cards</h2>
              </div>
              <Link href="/watch" className="btn btn-ghost btn-sm">
                Watch notes →
              </Link>
            </div>

            {open.length === 0 ? (
              <div className="notice notice-info">
                <strong>No open cards.</strong>
                <div>
                  Forward an invoice to your address on{' '}
                  <Link href="/setup">setup</Link> and the next one lands here within seconds of arrival.
                </div>
              </div>
            ) : (
              <div className="cards">
                {open.map((card) => (
                  <Link className="card-item" href={`/cards/${card.loadNumber}`} key={card.id}>
                    <div className="card-main">
                      <div className="card-top">
                        <span className="mono small">{card.loadNumber}</span>
                        <VerdictChip verdict={card.payload.audit.verdict} />
                        {!card.userId && <span className="chip chip-plain">demo tenant</span>}
                      </div>
                      <div className="card-carrier">{card.carrier}</div>
                      <div className="small muted">
                        {[card.origin, card.dest].filter(Boolean).join(' → ') || 'lane not recorded'} ·{' '}
                        {card.payload.audit.lines.filter((line) => line.status !== 'approve').length} flagged line
                        {card.payload.audit.lines.filter((line) => line.status !== 'approve').length === 1 ? '' : 's'}
                      </div>
                    </div>
                    <div className="card-amount">
                      <div className="amt">{formatUsd(cents(card.atRiskCents))}</div>
                      <div className="tiny muted">{formatUsd(cents(card.invoiceCents))} invoiced</div>
                      <div className={`chip ${card.slackPostedAt ? 'chip-clean' : 'chip-plain'}`} style={{ marginTop: 8 }}>
                        {card.slackPostedAt ? 'In chat' : 'Not posted'}
                      </div>
                    </div>
                  </Link>
                ))}
              </div>
            )}

            {decided.length > 0 && (
              <>
                <div className="kicker" style={{ marginTop: 34 }}>Closed this period</div>
                <div className="table-wrap" style={{ marginTop: 8 }}>
                  <table className="table">
                    <thead>
                      <tr>
                        <th>Load</th>
                        <th>Carrier</th>
                        <th>Decision</th>
                        <th className="num">At risk</th>
                        <th>Decided</th>
                      </tr>
                    </thead>
                    <tbody>
                      {decided.map((card) => (
                        <tr key={card.id}>
                          <td className="mono" style={{ fontSize: 12.5 }}>
                            <Link href={`/cards/${card.loadNumber}`}>{card.loadNumber}</Link>
                          </td>
                          <td>{card.carrier}</td>
                          <td className="small">{STATUS_LABEL[card.status]}</td>
                          <td className="num">{formatUsd(cents(card.atRiskCents))}</td>
                          <td className="small">{card.decidedAt ? card.decidedAt.toISOString().slice(0, 10) : '—'}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </>
            )}
          </div>
        </section>
      </main>
      <Footer />
    </>
  );
}

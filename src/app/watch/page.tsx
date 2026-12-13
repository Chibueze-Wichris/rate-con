import Link from 'next/link';

import { Footer, Nav } from '@/components/chrome';
import { requireAccess } from '@/lib/auth/guards';
import { listWatchNotes } from '@/lib/cards';
import { cents, formatUsd } from '@/lib/money';
import { laneLabel, watchLabel } from '@/lib/watch';

export const metadata = { title: 'Watch notes · MarginGuard' };

const ACTION_COPY: Record<string, string> = {
  caught: 'Caught by the match',
  approved: 'Approved by a person',
  short_paid: 'Short-paid',
  disputed: 'Disputed',
  held: 'Held for evidence',
  waived: 'Waived by a person',
};

export default async function WatchPage() {
  const viewer = await requireAccess('/watch');
  const notes = await listWatchNotes(viewer.user.id);
  const annual = viewer.access && viewer.subscription?.cadence === 'annual';

  const byCarrier = new Map<string, { occurrences: number; atRiskCents: number }>();
  for (const note of notes) {
    const entry = byCarrier.get(note.carrier) ?? { occurrences: 0, atRiskCents: 0 };
    entry.occurrences += note.occurrences;
    entry.atRiskCents += note.atRiskCents;
    byCarrier.set(note.carrier, entry);
  }
  const scorecards = [...byCarrier.entries()].sort((a, b) => b[1].occurrences - a[1].occurrences);
  const totalSeen = notes.reduce((total, note) => total + note.occurrences, 0);

  return (
    <>
      <Nav active="/watch" />
      <main>
        <section className="page-head">
          <div className="shell">
            <div className="breadcrumb">
              <Link href="/queue">Queue</Link> <span>/</span> <span>Watch notes</span>
            </div>
            <h1>Watch notes</h1>
            <p className="muted" style={{ marginTop: 8, maxWidth: '70ch' }}>
              Every caught charge and every human waiver is filed against the carrier, the lane and the charge type.
              This is the part of the account that compounds: after three months it is a record of which carriers and
              which docks repeatedly overbill you, and it does not exist anywhere else.
            </p>

            <div className="kpis">
              <div className="kpi">
                <div className="l">Notes</div>
                <div className="v">{notes.length}</div>
                <div className="s">carrier · lane · charge</div>
              </div>
              <div className="kpi">
                <div className="l">Charges seen</div>
                <div className="v">{totalSeen}</div>
                <div className="s">including repeats</div>
              </div>
              <div className="kpi risk">
                <div className="l">At risk logged</div>
                <div className="v">{formatUsd(cents(notes.reduce((total, note) => total + note.atRiskCents, 0)))}</div>
                <div className="s">across every note</div>
              </div>
              <div className="kpi ok">
                <div className="l">Carriers</div>
                <div className="v">{scorecards.length}</div>
                <div className="s">with at least one finding</div>
              </div>
            </div>
          </div>
        </section>

        <section className="section" style={{ paddingTop: 32 }}>
          <div className="shell">
            <div className="section-head" style={{ marginBottom: 16 }}>
              <div>
                <div className="kicker">The memory</div>
                <h2 style={{ fontSize: 22 }}>Every noted charge</h2>
              </div>
              {annual ? (
                <a className="btn btn-ghost btn-sm" href="/api/export/cards.csv">Export for the books (.csv)</a>
              ) : (
                <span className="pill-note">Annual plan · CSV export</span>
              )}
            </div>

            {notes.length === 0 ? (
              <div className="notice notice-info">
                <strong>No notes yet.</strong>
                <div>Notes appear the moment a card is created or decided.</div>
              </div>
            ) : (
              <div className="table-wrap">
                <table className="table">
                  <thead>
                    <tr>
                      <th>Carrier</th>
                      <th>Lane</th>
                      <th>Charge</th>
                      <th className="num">Seen</th>
                      <th className="num">At risk</th>
                      <th>Last action</th>
                      <th>Last load</th>
                    </tr>
                  </thead>
                  <tbody>
                    {notes.map((note) => (
                      <tr key={`${note.carrier}-${note.origin}-${note.dest}-${note.chargeKind}`}>
                        <td style={{ fontWeight: 550 }}>{note.carrier}</td>
                        <td className="small muted">{laneLabel(note)}</td>
                        <td>{watchLabel(note.chargeKind)}</td>
                        <td className="num">{note.occurrences}</td>
                        <td className="num">{formatUsd(cents(note.atRiskCents))}</td>
                        <td className="small">{ACTION_COPY[note.lastAction] ?? note.lastAction}</td>
                        <td className="mono small">
                          {note.lastLoad ? <Link href={`/cards/${note.lastLoad}`}>{note.lastLoad}</Link> : '—'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </section>

        <section className="section" style={{ paddingTop: 0, borderBottom: 0 }}>
          <div className="shell">
            <div className="kicker">Annual unlock</div>
            <h2 style={{ fontSize: 22, marginBottom: 8 }}>Carrier accessorial scorecards</h2>
            {annual ? (
              <div className="table-wrap">
                <table className="table">
                  <thead>
                    <tr>
                      <th>Carrier</th>
                      <th className="num">Charges noted</th>
                      <th className="num">At risk logged</th>
                      <th>Pattern</th>
                    </tr>
                  </thead>
                  <tbody>
                    {scorecards.map(([carrier, entry]) => (
                      <tr key={carrier}>
                        <td style={{ fontWeight: 550 }}>{carrier}</td>
                        <td className="num">{entry.occurrences}</td>
                        <td className="num">{formatUsd(cents(entry.atRiskCents))}</td>
                        <td className="small muted">
                          {entry.occurrences >= 3
                            ? 'Repeat offender — quote the history in the next dispute.'
                            : entry.occurrences === 2
                              ? 'Second occurrence — worth a clause conversation.'
                              : 'Single occurrence — watch it.'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="notice notice-warn">
                <strong>Scorecards are annual-only.</strong>
                <div>
                  They are the reward for staying: the longer the account runs, the more the history is worth.
                  Monthly accounts keep the notes but not the scored summary.{' '}
                  <Link href="/pricing?cadence=annual" style={{ color: 'inherit', textDecoration: 'underline' }}>
                    See the annual plan
                  </Link>
                  .
                </div>
              </div>
            )}
          </div>
        </section>
      </main>
      <Footer />
    </>
  );
}

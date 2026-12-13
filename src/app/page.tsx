import Link from 'next/link';

import { Footer, Nav } from '@/components/chrome';
import { auditCorpus } from '@/lib/corpus';
import { formatUsd } from '@/lib/money';
import { atRiskOf, kindLabel, summarise } from '@/lib/summary';

export default function Home() {
  const audits = auditCorpus();
  const summary = summarise(audits);

  const findings = audits
    .flatMap((audit) =>
      audit.lines
        .filter((line) => line.status !== 'approve')
        .map((line) => ({ audit, line, atRisk: atRiskOf(line) })),
    )
    .sort((a, b) => b.atRisk - a.atRisk);

  const headline = findings.slice(0, 4);
  const atRiskRate = (summary.atRiskRate * 100).toFixed(1);

  return (
    <>
      <Nav />

      <main>
        {/* ---------------------------------------------------------- hero */}
        <section className="hero">
          <div className="shell">
            <div className="hero-grid">
              <div>
                <div className="eyebrow">Free 10-load margin leak audit</div>
                <h1>
                  Your carriers are invoicing you for detention you <em>never agreed to</em>.
                </h1>
                <p className="lede">
                  Send ten recent carrier invoices with their rate confirmations and signed PODs. In three minutes
                  you get a line-by-line three-way match: what was contractually valid, what to short-pay, and what
                  to dispute — with the rate con clause and the POD timestamp attached to every dollar.
                </p>
                <div className="hero-actions">
                  <Link href="/audit" className="btn btn-accent">
                    Run the audit on 10 sample loads →
                  </Link>
                  <Link href="/method" className="btn btn-ghost">
                    See the rules
                  </Link>
                </div>
                <p className="hero-note">
                  No card, no integration, no email required to see the first three evidence packets. Sample loads
                  only — the tool runs on the documents in this app.
                </p>

                <div className="stat-row">
                  <div className="stat">
                    <div className="n">{formatUsd(summary.totals.invoicedCents)}</div>
                    <div className="l">Invoiced</div>
                  </div>
                  <div className="stat">
                    <div className="n">{formatUsd(summary.totals.recoverableCents)}</div>
                    <div className="l">Should be credited</div>
                  </div>
                  <div className="stat">
                    <div className="n">{formatUsd(summary.totals.heldCents)}</div>
                    <div className="l">Held for evidence</div>
                  </div>
                  <div className="stat">
                    <div className="n">10 / 10</div>
                    <div className="l">Eval loads exact</div>
                  </div>
                </div>
              </div>

              {/* receipt */}
              <div className="receipt">
                <div className="stamp">AT RISK</div>
                <div className="receipt-top">
                  <div className="receipt-label">Ten loads · one brokerage</div>
                  <div className="receipt-total">{formatUsd(summary.totals.atRiskCents)}</div>
                  <div className="receipt-sub">
                    {formatUsd(summary.totals.recoverableCents)} recoverable ·{' '}
                    {formatUsd(summary.totals.heldCents)} held · {atRiskRate}% of invoiced
                  </div>
                </div>
                <div className="receipt-rows">
                  {headline.map(({ audit, line, atRisk }) => (
                    <div className="receipt-row" key={`${audit.loadNumber}-${line.lineNo}`}>
                      <div>
                        <div style={{ fontWeight: 550 }}>{kindLabel(line.kind)}</div>
                        <div className="tiny muted">
                          {audit.loadNumber} · {audit.carrierName}
                        </div>
                      </div>
                      <div className="amt">{formatUsd(atRisk)}</div>
                    </div>
                  ))}
                </div>
                <div className="receipt-foot">
                  <span>{findings.length} lines flagged across 10 loads</span>
                  <Link href="/audit">Open the audit</Link>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* ---------------------------------------------------------- how */}
        <section className="section" id="how">
          <div className="shell">
            <div className="section-head">
              <div>
                <div className="kicker">The job</div>
                <h2>Twelve minutes per invoice, three documents, one number.</h2>
                <p className="section-lede">
                  A carrier emails a PDF invoice ten days after delivery with a $337.50 detention line. Someone in
                  AP opens the rate confirmation, finds the free-time clause, opens the POD, reads the in and out
                  times, does the arithmetic, and writes an email. That is the whole job — and it is done badly
                  under time pressure, or not at all.
                </p>
              </div>
            </div>

            <div className="steps">
              <div className="step">
                <div className="num">01</div>
                <h3>Assemble the three documents</h3>
                <p>
                  Rate confirmation, carrier invoice, signed POD — matched on the load number. If the POD is
                  missing or the release time is blank, that is a finding, not a failure.
                </p>
              </div>
              <div className="step">
                <div className="num">02</div>
                <h3>Recompute every charge</h3>
                <p>
                  Deterministic rules only: free time, the clock the rate con actually uses, the hourly rate, the
                  cap, receipt requirements, pre-approval, duplicate submissions. No model touches a number.
                </p>
              </div>
              <div className="step">
                <div className="num">03</div>
                <h3>Produce the evidence packet</h3>
                <p>
                  Four verdicts per line — approve, short-pay, dispute, hold — each with the clause quoted, the
                  timestamps cited, the arithmetic shown, and a dispute letter a human sends.
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* ---------------------------------------------------------- findings */}
        <section className="section" id="findings">
          <div className="shell">
            <div className="section-head">
              <div>
                <div className="kicker">What the match found</div>
                <h2>Six different ways an invoice goes wrong.</h2>
                <p className="section-lede">
                  Every finding below is a real line item in the sample corpus, computed from the documents. Each
                  one opens the evidence packet with its citations.
                </p>
              </div>
              <Link href="/audit" className="btn btn-ghost btn-sm">
                All ten loads →
              </Link>
            </div>

            <div className="findings">
              {findings.slice(0, 6).map(({ audit, line, atRisk }) => (
                <Link className="finding" href={`/audit/${audit.loadNumber}`} key={`${audit.loadNumber}-${line.lineNo}`}>
                  <div className="top">
                    <h4>{kindLabel(line.kind)}</h4>
                    <span className="amt">{formatUsd(atRisk)}</span>
                  </div>
                  <p>{line.reasons[0]}</p>
                  <div className="ref">
                    {audit.loadNumber} · {audit.carrierName}
                  </div>
                </Link>
              ))}
            </div>
          </div>
        </section>

        {/* ---------------------------------------------------------- evidence */}
        <section className="section">
          <div className="shell">
            <div className="hero-grid" style={{ alignItems: 'center' }}>
              <div>
                <div className="kicker">Why this is different</div>
                <h2 style={{ fontFamily: 'var(--serif)', fontSize: 'clamp(26px,3vw,34px)', lineHeight: 1.15 }}>
                  A number with no citation is a guess with a font.
                </h2>
                <p className="section-lede" style={{ marginTop: 14 }}>
                  Anyone can flag a $337.50 detention charge. What ends the argument is naming the clause and the
                  timestamp: free time began at the later of the appointment and the check-in, the truck left at
                  11:22, so three and a half billable hours at fifty dollars is $175, and the rate confirmation caps
                  detention at $150.
                </p>
                <p className="section-lede">
                  That paragraph is what a carrier pays attention to. It is also what your AP specialist can read
                  aloud, word for word, and be right.
                </p>
                <div className="pill-note" style={{ marginTop: 8 }}>
                  <span>◆</span> Every figure reproducible from three documents
                </div>
              </div>

              <div className="doc" style={{ background: 'var(--card)', padding: '22px 24px' }}>
                <div className="kind">Detention · MG-4472 · Blackwater Haulage</div>
                <div className="math" style={{ marginTop: 10 }}>
                  <div className="row">
                    <span>clock start</span>
                    <span>06:00 (appointment)</span>
                  </div>
                  <div className="row">
                    <span>free time</span>
                    <span>2 hr → ends 08:00</span>
                  </div>
                  <div className="row">
                    <span>release</span>
                    <span>11:22</span>
                  </div>
                  <div className="row">
                    <span>billable</span>
                    <span>3.50 hr (quarter hours, up)</span>
                  </div>
                  <div className="row">
                    <span>× $50.00</span>
                    <span>$175.00</span>
                  </div>
                  <div className="row">
                    <span>cap $150.00</span>
                    <span>$150.00</span>
                  </div>
                  <div className="row" style={{ borderTop: '1px solid var(--line)', marginTop: 6, paddingTop: 6 }}>
                    <span>allowed</span>
                    <span style={{ color: 'var(--risk)', fontWeight: 700 }}>$150.00</span>
                  </div>
                </div>
                <div className="cite" style={{ marginTop: 12 }}>
                  <span className="src">Rate confirmation</span>
                  &ldquo;Detention: free time begins two (2) hours after the later of the scheduled appointment time
                  and the driver&apos;s check-in at the facility. Thereafter $50.00 per hour, maximum $150.00 per
                  load.&rdquo;
                </div>
                <div className="cite">
                  <span className="src">POD</span>
                  appointment 06:00 · arrival 05:41 · check-in 05:58 · departure 11:22
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* ---------------------------------------------------------- pricing */}
        <section className="section" id="pricing">
          <div className="shell">
            <div className="section-head">
              <div>
                <div className="kicker">After the audit</div>
                <h2>What it costs if the audit finds something.</h2>
                <p className="section-lede">
                  The audit is free because it is the only honest way to sell this: you should see the recovery
                  before you see a contract. Every tier below is a gate in front of money leaving the building.
                </p>
              </div>
            </div>

            <div className="pricing">
              <div className="tier">
                <div className="name">Margin leak audit</div>
                <div className="price">Free</div>
                <div className="per">10 loads, one time</div>
                <ul>
                  <li>Three-way match on ten loads</li>
                  <li>Evidence packets with citations</li>
                  <li>Dispute drafts, human-sent</li>
                  <li>No card, no integration</li>
                </ul>
              </div>
              <div className="tier featured">
                <div className="name">Core</div>
                <div className="price">$299</div>
                <div className="per">per month · up to 500 loads</div>
                <ul>
                  <li>Forward invoices to a dedicated inbox</li>
                  <li>Automatic match on arrival</li>
                  <li>Approval cards in Slack or Teams</li>
                  <li>One-click short-pay drafting</li>
                </ul>
              </div>
              <div className="tier">
                <div className="name">Tier 1</div>
                <div className="price">$799</div>
                <div className="per">per month · multi-entity</div>
                <ul>
                  <li>QuickBooks, Xero, NetSuite sync</li>
                  <li>Carrier accessorial scorecards</li>
                  <li>Lane-level watch notes</li>
                  <li>Repeat-offender flagging</li>
                </ul>
              </div>
              <div className="tier">
                <div className="name">Tier 2</div>
                <div className="price">$1,999</div>
                <div className="per">per month + recovery share</div>
                <ul>
                  <li>Full AP/AR reconciliation desk</li>
                  <li>Historical 12-month back-audit</li>
                  <li>White-glove onboarding</li>
                  <li>Recovery-linked fee, modelled first</li>
                </ul>
              </div>
            </div>

            <p className="small muted" style={{ marginTop: 16, maxWidth: '70ch' }}>
              On recovery-linked pricing: it only makes sense when your customer contracts pass accessorials
              through. We model it against your actual book before anyone signs, because a fee that scales with
              disputes can quietly turn into an incentive to pick fights.
            </p>
          </div>
        </section>

        {/* ---------------------------------------------------------- faq */}
        <section className="section" id="faq">
          <div className="shell-narrow">
            <div className="kicker">Questions worth asking</div>
            <h2 style={{ fontFamily: 'var(--serif)', fontSize: 30, marginBottom: 22 }}>
              The ones a broker actually asks.
            </h2>

            <details className="faq">
              <summary>Is 19.7% of invoiced freight really leaking?</summary>
              <p>
                No. The sample corpus is deliberately loaded: one clean load, one detention overbill, one
                unauthorised liftgate, one duplicate submission, one unapproved TMS charge, one fuel surcharge on an
                all-in rate. It is a test suite, not a survey. Do not scale this percentage to your book. The claim
                worth making is narrower and stronger: this is what the engine finds when a failure exists, and it
                finds it every time.
              </p>
            </details>

            <details className="faq">
              <summary>Does anything get sent to a carrier automatically?</summary>
              <p>
                No. The app produces a draft and an evidence packet. A person reads it, copies it, and sends it.
                Auto-disputing is a good way to lose a carrier over a $12 rounding difference, and it puts your
                relationships on autopilot.
              </p>
            </details>

            <details className="faq">
              <summary>Is an LLM deciding what I owe?</summary>
              <p>
                No. There is no model in the money path. The match is a deterministic function of three documents,
                with integer cents and explicit rules; the eval harness re-checks all ten loads against
                hand-verified figures. A language model, when we add one, will be confined to reading messy scans
                into typed fields — never to arithmetic, and never to deciding whether to pay.
              </p>
            </details>

            <details className="faq">
              <summary>What happens when the documents disagree or the POD is incomplete?</summary>
              <p>
                That is the fourth verdict: <strong>hold</strong>. Not disputed, not approved — held pending a
                specific document, with the request written out. A wrong dispute costs you a carrier relationship;
                a missed overbill costs you a few hundred dollars. The engine is tuned to prefer being slow to
                being wrong.
              </p>
            </details>

            <details className="faq">
              <summary>What do you do with my documents?</summary>
              <p>
                The free audit is designed to run single-tenant and to be deleted on request. Carrier invoices are
                commercially confidential, and no broker should send them to a free-tier model that reserves
                training rights. If you want the boring version in writing before you send anything, ask for it and
                we will send the data policy and a DPA.
              </p>
            </details>
          </div>
        </section>

        {/* ---------------------------------------------------------- close */}
        <section className="section" style={{ borderBottom: 0 }}>
          <div className="shell">
            <div
              style={{
                background: 'var(--navy)',
                color: '#f4efe4',
                borderRadius: 5,
                padding: '44px 40px',
                display: 'flex',
                justifyContent: 'space-between',
                gap: 30,
                alignItems: 'center',
                flexWrap: 'wrap',
              }}
            >
              <div style={{ maxWidth: '52ch' }}>
                <div className="kicker" style={{ color: '#c8a267' }}>
                  Start here
                </div>
                <h2 style={{ fontFamily: 'var(--serif)', fontSize: 30, lineHeight: 1.15 }}>
                  Ten loads. Three documents each. One number you can defend.
                </h2>
                <p style={{ color: '#c9c2b4', marginTop: 12, marginBottom: 0, fontSize: 14.5 }}>
                  Run it on the sample first. If the arithmetic holds up, send your own ten.
                </p>
              </div>
              <Link href="/audit" className="btn btn-accent">
                Open the sample audit →
              </Link>
            </div>
          </div>
        </section>
      </main>

      <Footer />
    </>
  );
}

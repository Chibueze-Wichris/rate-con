import Link from 'next/link';

import { Footer, Nav } from '@/components/chrome';
import { auditCorpus } from '@/lib/corpus';
import { GUARANTEE, PLANS, dollars } from '@/lib/billing/plans';
import { formatUsd } from '@/lib/money';
import { summarise } from '@/lib/summary';

export default function Home() {
  const summary = summarise(auditCorpus());

  return (
    <>
      <Nav />
      <main>
        <section className="hero">
          <div className="shell">
            <div className="hero-grid">
              <div>
                <div className="eyebrow">The inbox watcher for carrier invoices</div>
                <h1>
                  AP is paying detention your rate confirmation <em>never agreed to</em>.
                </h1>
                <p className="lede">
                  One forwarding rule from the billing inbox. Every carrier invoice is matched against its rate
                  confirmation and signed POD, and a card lands in Slack or Teams naming the mismatch, the clause and
                  the number — with a dispute draft one click away.
                </p>
                <div className="hero-actions">
                  <Link href="/pricing" className="btn btn-accent">
                    Start Core — $299/month
                  </Link>
                  <Link href="/method" className="btn btn-ghost">
                    The nine rules
                  </Link>
                </div>
                <p className="hero-note">
                  No free audit, no trial, no card form pretending to be a demo. The first 30 days are covered by the
                  {' '}{GUARANTEE.headline.toLowerCase()}.
                </p>

                <div className="stat-row">
                  <div className="stat">
                    <div className="n">{formatUsd(summary.totals.invoicedCents)}</div>
                    <div className="l">Demo tenant invoiced</div>
                  </div>
                  <div className="stat">
                    <div className="n">{formatUsd(summary.totals.atRiskCents)}</div>
                    <div className="l">Caught before payment</div>
                  </div>
                  <div className="stat">
                    <div className="n">{summary.audits.length}</div>
                    <div className="l">Seeded cards</div>
                  </div>
                  <div className="stat">
                    <div className="n">0</div>
                    <div className="l">Model calls in the money path</div>
                  </div>
                </div>
              </div>

              <div className="slack-mock">
                <div className="slack-head">
                  <span className="slack-dot" aria-hidden="true" />
                  <span>#freight-billing</span>
                  <span className="slack-app">MarginGuard</span>
                </div>
                <div className="slack-card">
                  <div className="slack-title">MG-4472 · Blackwater Haulage</div>
                  <div className="slack-fields">
                    <div>
                      <span className="l">Invoiced</span>
                      <span className="v">$2,450.00</span>
                    </div>
                    <div>
                      <span className="l">At risk</span>
                      <span className="v risk">$187.50</span>
                    </div>
                    <div>
                      <span className="l">Lane</span>
                      <span className="v">Laredo, TX → Memphis, TN</span>
                    </div>
                    <div>
                      <span className="l">Charge</span>
                      <span className="v">Detention, no terms agreed</span>
                    </div>
                  </div>
                  <div className="slack-quote">
                    &ldquo;Rate confirmation is silent on detention; invoice bills 3.75 hours at $50.00.&rdquo;
                  </div>
                  <div className="slack-actions">
                    <span className="slack-btn primary">Open the evidence packet</span>
                    <span className="slack-btn">Draft the dispute</span>
                  </div>
                  <div className="slack-foot">Draft only. MarginGuard never sends anything to a carrier.</div>
                </div>
                <div className="slack-note">
                  This is the whole product: a card where AP already works, with the arithmetic attached.
                </div>
              </div>
            </div>
          </div>
        </section>

        <section className="section" id="how">
          <div className="shell">
            <div className="section-head">
              <div>
                <div className="kicker">The job</div>
                <h2>Twelve minutes an invoice, done by a rule instead of a person.</h2>
                <p className="section-lede">
                  A carrier emails a PDF invoice ten days after delivery with a $337.50 detention line. Someone opens
                  the rate confirmation, finds the free-time clause, opens the POD, reads the in and out times, does the
                  arithmetic, and writes an email. Or, more often, nobody does.
                </p>
              </div>
            </div>

            <div className="steps">
              <div className="step">
                <div className="num">01</div>
                <h3>Forward the billing inbox</h3>
                <p>
                  One rule, ten seconds. Your address takes the invoice, the rate confirmation and the PODs — in any
                  order, in any number of emails, matched on the load number.
                </p>
              </div>
              <div className="step">
                <div className="num">02</div>
                <h3>The match runs on arrival</h3>
                <p>
                  Free time, the clock the rate con actually uses, the hourly rate, the cap, receipt requirements,
                  pre-approval, duplicate submissions. Deterministic code, integer cents, no model in the money path.
                </p>
              </div>
              <div className="step">
                <div className="num">03</div>
                <h3>The card lands in chat</h3>
                <p>
                  Slack or Teams gets the load, the carrier, the amount at risk and the quoted clause. Approve,
                  short-pay, dispute or hold — and the lane watch note updates itself.
                </p>
              </div>
            </div>
          </div>
        </section>

        <section className="section">
          <div className="shell">
            <div className="hero-grid" style={{ alignItems: 'center' }}>
              <div>
                <div className="kicker">Why it sticks</div>
                <h2 style={{ fontFamily: 'var(--serif)', fontSize: 'clamp(26px,3vw,34px)', lineHeight: 1.15 }}>
                  After three months, cancelling costs you the memory.
                </h2>
                <p className="section-lede" style={{ marginTop: 14 }}>
                  Every caught charge, and every charge a person waives, is filed against the carrier, the lane and the
                  charge type. Not a dashboard you have to remember to open — a record that gets sharper with each
                  invoice: this carrier billed an unagreed liftgate on this lane before, this dock billed detention
                  from the appointment instead of the check-in, this shipper&apos;s PODs never carry a release time.
                </p>
                <p className="section-lede">
                  That history is the annual plan. It is also the reason a spreadsheet cannot replace it: nobody
                  re-types three months of waivers on the way out.
                </p>
                <div className="pill-note" style={{ marginTop: 8 }}>
                  <span>◆</span> Every figure reproducible from three documents
                </div>
              </div>

              <div className="watch-mock">
                <div className="block-label">Watch notes · Blackwater Haulage</div>
                <div className="watch-line">
                  <span>Laredo, TX → Memphis, TN</span>
                  <span className="mono">detention ×3</span>
                </div>
                <div className="watch-line">
                  <span>Laredo, TX → Memphis, TN</span>
                  <span className="mono">fuel on all-in ×2</span>
                </div>
                <div className="watch-line">
                  <span>El Paso, TX → Tulsa, OK</span>
                  <span className="mono">liftgate ×1</span>
                </div>
                <div className="watch-foot">
                  Last seen 3 Dec 2026 · 6 charges, $1,204.50 at risk · 4 disputed, 2 waived
                </div>
              </div>
            </div>
          </div>
        </section>

        <section className="section" id="pricing">
          <div className="shell">
            <div className="section-head">
              <div>
                <div className="kicker">Pricing</div>
                <h2>Priced so one catch pays for the month.</h2>
                <p className="section-lede">
                  Core is $299 a month. A single unapproved detention charge is usually more than that. Annual is ten
                  months&apos; price and unlocks the back-audit, the accounting export and the carrier scorecards.
                </p>
              </div>
              <Link href="/pricing" className="btn btn-ghost btn-sm">
                Full pricing →
              </Link>
            </div>

            <div className="pricing pricing-3">
              {PLANS.map((plan) => (
                <div className={`tier${plan.featured ? ' featured' : ''}`} key={plan.id}>
                  <div className="name">{plan.name}</div>
                  <div className="price">{dollars(plan.monthlyCents)}</div>
                  <div className="per">per month · {dollars(plan.annualCents)} a year</div>
                  <div className="small muted" style={{ marginTop: 10 }}>{plan.scope}</div>
                  <ul>
                    {plan.features.map((feature) => (
                      <li key={feature}>{feature}</li>
                    ))}
                  </ul>
                  <Link href="/pricing" className={plan.featured ? 'btn btn-accent' : 'btn btn-primary'}>
                    Choose {plan.name}
                  </Link>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section className="section" id="faq">
          <div className="shell-narrow">
            <div className="kicker">Questions worth asking</div>
            <h2 style={{ fontFamily: 'var(--serif)', fontSize: 30, marginBottom: 22 }}>
              The ones a broker actually asks.
            </h2>

            <details className="faq">
              <summary>Why is there no free audit or trial?</summary>
              <p>
                Because a free audit is either a sales call with extra steps or a data-collection exercise, and both
                waste your week. Instead the risk sits with us: pay for the month, and if the first 30 days do not catch
                three times the fee in unapproved charges, you get the money back. You keep the watch notes either way.
              </p>
            </details>

            <details className="faq">
              <summary>Is an LLM deciding what I owe?</summary>
              <p>
                No. A vision model reads scanned invoices and handwritten PODs into typed fields; that is the only
                place a model touches a document. Every calculation, every rule and every verdict is deterministic
                TypeScript over integer cents, and the eval harness re-checks ten hand-verified loads before anything
                ships.
              </p>
            </details>

            <details className="faq">
              <summary>What happens when the documents disagree, or the POD has no release time?</summary>
              <p>
                That is the fourth verdict: <strong>hold</strong>. Not disputed, not approved — held pending a
                specific document, with the request written out. A wrong dispute costs you a carrier relationship; a
                missed overbill costs a few hundred dollars. The engine is tuned to prefer being slow to being wrong.
              </p>
            </details>

            <details className="faq">
              <summary>Does anything get sent to a carrier automatically?</summary>
              <p>
                No. The app produces a draft and an evidence packet. A person reads it, copies it, and sends it.
                Auto-disputing is a good way to lose a carrier over a $12 rounding difference.
              </p>
            </details>

            <details className="faq">
              <summary>What if Slack or Teams is not where we work?</summary>
              <p>
                The cards live in the queue either way. Chat delivery is what makes it stick — approval happens where
                the person already is — but the queue is a complete surface, and the CSV export on annual feeds the
                books.
              </p>
            </details>
          </div>
        </section>

        <section className="section" style={{ borderBottom: 0 }}>
          <div className="shell">
            <div className="close-block">
              <div style={{ maxWidth: '52ch' }}>
                <div className="kicker" style={{ color: '#c8a267' }}>Start here</div>
                <h2 style={{ fontFamily: 'var(--serif)', fontSize: 30, lineHeight: 1.15 }}>
                  One forwarding rule. Cards by tomorrow morning.
                </h2>
                <p style={{ color: '#c9c2b4', marginTop: 12, marginBottom: 0, fontSize: 14.5 }}>
                  {GUARANTEE.body}
                </p>
              </div>
              <Link href="/pricing" className="btn btn-accent">
                Start Core — $299/month →
              </Link>
            </div>
          </div>
        </section>
      </main>
      <Footer />
    </>
  );
}

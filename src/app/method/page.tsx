import Link from 'next/link';

import { Footer, Nav } from '@/components/chrome';
import { auditCorpus } from '@/lib/corpus';
import { formatUsd } from '@/lib/money';
import { summarise } from '@/lib/summary';

const RULES: { id: string; title: string; body: string[] }[] = [
  {
    id: 'detention-math',
    title: 'The clock, the rate, the cap',
    body: [
      'Detention is recomputed from the POD, not taken from the invoice. The engine reads which clock the rate confirmation uses — arrival, check-in, appointment, or the later of appointment and check-in — advances it by the free hours, counts the wait to release in quarter hours rounded up, multiplies by the contracted rate, and applies the cap.',
      'Rounding up in the carrier’s favour is deliberate. The engine should not manufacture a dispute by shaving six minutes off a claim.',
    ],
  },
  {
    id: 'detention-clock',
    title: 'Which clock applies',
    body: [
      'Half the detention arguments in freight are really arguments about when the clock started. A carrier that starts at arrival bills differently from one that starts at the appointment; the rate con decides, not the carrier’s tariff. Every rate con in the sample names its clock, and the audit quotes that sentence back.',
      'When the invoice and the rate con disagree about the clock, the rate con wins and the difference is short-paid — with the arrival, check-in and departure times printed next to it.',
    ],
  },
  {
    id: 'detention-no-terms',
    title: 'Silence is not agreement',
    body: [
      'If the rate confirmation never mentions detention, there is no agreed free time, no agreed rate and no cap. That is not a number the engine can validate, so it does not invent one: the line is held and a human decides. In the sample, load MG-4480 is exactly this case — $240 with a signed facility time sheet and nothing on the rate con to bill it against.',
    ],
  },
  {
    id: 'detention-no-evidence',
    title: 'Missing paperwork is a hold, not a dispute',
    body: [
      'A POD that records arrival and check-in but leaves the release column blank cannot support or refute a detention claim. The engine puts the charge on hold and writes out what is missing. Disputing it would be guessing; paying it would be worse.',
    ],
  },
  {
    id: 'lumper-no-receipt',
    title: 'Lumpers are receipts, not memories',
    body: [
      'A lumper is reimbursable only against an itemised facility receipt, and only up to the pre-approved cap. No receipt means hold; over the cap means short-pay the excess. The carrier keeps the rest.',
    ],
  },
  {
    id: 'liftgate-unauthorized',
    title: 'No authorisation, no charge',
    body: [
      'Liftgate, residential delivery, inside delivery and extra stops are only payable when the rate confirmation authorises them or the broker approved them in writing before the service happened. A dock-level delivery with a liftgate on the invoice is a full dispute.',
    ],
  },
  {
    id: 'tonu-delivered',
    title: 'TONU means the truck never rolled',
    body: [
      'A truck-ordered-not-used fee is payable when the load is cancelled after dispatch. If there is a signed POD, the load ran, and the fee is not payable. The engine checks the POD before it checks the amount.',
    ],
  },
  {
    id: 'fuel-included',
    title: 'All-in means all in',
    body: [
      'When the rate confirmation quotes an all-in rate with fuel included, a separate fuel surcharge is a duplicate charge on the same service. This is one of the easiest recoveries in freight and one of the most commonly missed, because the surcharge looks like a line item rather than an error.',
    ],
  },
  {
    id: 'duplicate-invoice',
    title: 'The same invoice, twice',
    body: [
      'Before approving anything, the engine compares the invoice against prior submissions for that carrier and load. Same load, same total, different invoice number, and the entire submission — not just the accessorials — is disputed. In the sample this is the single largest finding at $2,420.',
    ],
  },
];

export default function MethodPage() {
  const summary = summarise(auditCorpus());

  return (
    <>
      <Nav />
      <main>
        <section className="page-head">
          <div className="shell-narrow">
            <div className="breadcrumb">
              <Link href="/">MarginGuard</Link> <span>/</span> <span>The rules</span>
            </div>
            <h1 style={{ maxWidth: '22ch' }}>The rules, in the open.</h1>
            <p className="lede" style={{ marginTop: 16 }}>
              Every dollar this app moves is decided by a deterministic rule you can read, test, and disagree
              with. No language model touches the arithmetic, the verdict, or the letter.
            </p>
          </div>
        </section>

        <section className="section">
          <div className="shell-narrow">
            <div className="kicker">How a load is judged</div>
            <h2 style={{ fontFamily: 'var(--serif)', fontSize: 28, marginBottom: 18 }}>
              Four verdicts, and one of them is “I don’t know”.
            </h2>
            <div className="steps" style={{ gridTemplateColumns: '1fr' }}>
              <div className="step">
                <div className="num">APPROVE</div>
                <h3>The charge survives the match</h3>
                <p>
                  It is inside the terms, documented, and not duplicated. You pay it and move on. On the sample,
                  that is {formatUsd(summary.totals.approvedCents)} of {formatUsd(summary.totals.invoicedCents)}.
                </p>
              </div>
              <div className="step">
                <div className="num">SHORT-PAY</div>
                <h3>Part of it survives</h3>
                <p>
                  A detention claim that is genuinely owed but overbilled: the documented hours at the contracted
                  rate and cap are paid, the excess is deducted, and the carrier can see the working.
                </p>
              </div>
              <div className="step">
                <div className="num">DISPUTE</div>
                <h3>None of it survives</h3>
                <p>
                  Unauthorised, duplicated, already delivered, or on an all-in rate. The full amount is withheld
                  and the letter names the clause that withholds it.
                </p>
              </div>
              <div className="step">
                <div className="num">HOLD</div>
                <h3>The paperwork cannot settle it</h3>
                <p>
                  Missing receipt, blank release time, no detention terms at all. The charge is neither paid nor
                  disputed; a specific document is requested. This is the state most invoice tools do not have,
                  and it is the one that protects the carrier relationship.
                </p>
              </div>
            </div>
          </div>
        </section>

        <section className="section">
          <div className="shell-narrow">
            <div className="kicker">The rule set</div>
            <h2 style={{ fontFamily: 'var(--serif)', fontSize: 28, marginBottom: 6 }}>Nine rules, one function.</h2>
            <p className="small muted" style={{ marginBottom: 24 }}>
              Each rule returns a verdict with reasons, the arithmetic and citations. They live behind a single
              interface: <code style={{ fontFamily: 'var(--mono)', fontSize: 12.5 }}>matchLoad(rateCon, invoice, pod)</code>.
            </p>

            {RULES.map((rule) => (
              <div className="rule" key={rule.id}>
                <div>
                  <h3>{rule.title}</h3>
                  <code>{rule.id}</code>
                </div>
                <div>
                  {rule.body.map((paragraph) => (
                    <p key={paragraph.slice(0, 24)}>{paragraph}</p>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </section>

        <section className="section">
          <div className="shell-narrow">
            <div className="kicker">The scoreboard</div>
            <h2 style={{ fontFamily: 'var(--serif)', fontSize: 28, marginBottom: 10 }}>
              Ten loads, hand-checked, no mirrors.
            </h2>
            <p className="section-lede" style={{ marginBottom: 18 }}>
              The ground truth in <code style={{ fontFamily: 'var(--mono)', fontSize: 12.5 }}>evals/expected/</code>{' '}
              was written by hand from the printed documents, not exported from the engine. The eval compares the
              two and fails the build on any difference in verdict, amount or rule, so a change that quietly moves a
              dollar breaks something.
            </p>
            <div className="math" style={{ fontSize: 13, lineHeight: 1.9 }}>
              <div className="row">
                <span>loads exact</span>
                <span>10 / 10</span>
              </div>
              <div className="row">
                <span>line verdicts exact</span>
                <span>18 / 18</span>
              </div>
              <div className="row">
                <span>invoiced</span>
                <span>{formatUsd(summary.totals.invoicedCents)}</span>
              </div>
              <div className="row">
                <span>recoverable</span>
                <span>{formatUsd(summary.totals.recoverableCents)}</span>
              </div>
              <div className="row">
                <span>held</span>
                <span>{formatUsd(summary.totals.heldCents)}</span>
              </div>
              <div className="row">
                <span>model calls</span>
                <span>0</span>
              </div>
            </div>
            <p className="small muted" style={{ marginTop: 12 }}>
              Run it yourself: <code style={{ fontFamily: 'var(--mono)', fontSize: 12.5 }}>npm run eval</code>
            </p>
          </div>
        </section>

        <section className="section">
          <div className="shell-narrow">
            <div className="kicker">Limits</div>
            <h2 style={{ fontFamily: 'var(--serif)', fontSize: 28, marginBottom: 18 }}>What this does not do.</h2>
            <div className="note-box" style={{ marginBottom: 14 }}>
              <strong>It does not read your PDFs yet.</strong>
              This build runs on a sample corpus of thirty-one documents with a typed ingestion seam. Extracting
              fields from a scanned POD is the next engineering problem, and it is the one that decides whether the
              product works on real paper — so it gets measured with per-field recall before anyone trusts it.
            </div>
            <div className="note-box" style={{ marginBottom: 14 }}>
              <strong>It does not decide whether to send.</strong>
              Every letter is a draft. Human-in-the-loop is not a v2 feature; it is the reason a broker would let
              this near their carrier relationships at all.
            </div>
            <div className="note-box" style={{ marginBottom: 14 }}>
              <strong>It does not know your customer contracts.</strong>
              Whether an accessorial passes through to your shipper is a different question from whether it is
              payable to the carrier. That is a Tier 1 problem and it needs your contract data, not a clever prompt.
            </div>
            <div className="note-box">
              <strong>It does not extrapolate.</strong>
              {formatUsd(summary.totals.atRiskCents)} at risk on ten deliberately-loaded loads is a test result, not
              a forecast. Anybody quoting you a percentage of your freight spend before reading your documents is
              selling, not auditing.
            </div>

            <div style={{ marginTop: 30 }}>
              <Link href="/audit" className="btn btn-primary">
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

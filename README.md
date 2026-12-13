# MarginGuard — the free 10-load margin leak audit

A working lead magnet for a freight-billing product: a RateCon-to-invoice three-way
match that audits ten carrier invoices against their rate confirmations and signed
Proofs of Delivery, then produces an evidence packet and a short-pay dispute letter
for every line that does not survive the match.

**Live:** https://marginguard-ruby.vercel.app · **Repo branch:** `arena/4f14e48c-rate-con`

**The number matters less than the proof.** Every flagged dollar carries the rate
confirmation clause that governs it and the POD timestamp that contradicts it. No
language model touches the arithmetic, the verdict, or the letter.

---

## What is in here

| Path | What it is |
| --- | --- |
| `src/lib/match.ts` | The deep module: `matchLoad(rateCon, invoice, pod) → LoadAudit`. Nine deterministic rules behind one interface. |
| `src/lib/domain.ts` | The typed documents: `RateCon`, `Invoice`, `Pod`, and the four-state `LineVerdict` union. |
| `src/lib/dispute.ts` | Deterministic dispute drafting, assembled from the audit's own citations. |
| `src/lib/summary.ts` | Portfolio maths: at-risk totals, breakdown by charge type, carrier findings. |
| `scripts/generate_documents.py` | Renders the 10-load corpus: 31 PDFs across three rate-con layouts, three invoice layouts and three POD styles. |
| `public/documents/<load>/` | The rendered documents. Open them; they are the evidence. |
| `src/data/loads.json` | Typed fixtures the engine consumes. |
| `evals/expected/*.json` | Hand-verified ground truth, written from the printed documents. |
| `evals/run-eval.ts` | The scoreboard: compares engine output to ground truth. |
| `src/lib/match.test.ts` | 19 unit tests: each rule, the invariants, the golden set, the drafts. |
| `docs/board-report.html` | The board of advisers session that shaped the build. |

## Run it

```bash
npm install
npm run dev        # http://localhost:3000
npm run eval       # 10 loads, 18 lines, compared to hand-written ground truth
npm test           # unit + golden-set tests
npm run typecheck
npm run docs       # regenerate the sample documents (needs python3 + reportlab)
```

## The audit, in one paragraph

A carrier invoices 4.5 hours of detention at $75/hr — $337.50. The rate confirmation
gives two free hours from the later of the appointment and the check-in, at $50/hr,
capped at $150. The POD says the truck arrived 05:41, checked in 05:58, was released
11:22. The clock starts at 06:00, free time ends 08:00, so 3.37 hours are billable,
rounded up to 3.50, at $50 is $175, and the cap brings it to $150. Approved: $150.
Short-paid: $187.50. The letter quotes the clause and the timestamps, and a human
sends it.

## Four verdicts, not two

- **Approve** — the charge survives the match.
- **Short-pay** — part of it survives at the contracted rate, cap or documented hours.
- **Dispute** — none of it survives: unauthorised, duplicated, already delivered, or
  billed on top of an all-in rate.
- **Hold** — the paperwork cannot settle it. A receipt is missing, the release time
  is blank, or the rate con never mentioned detention. A specific document is
  requested instead of a fight being started.

The fourth state is the product decision that matters. A wrong dispute costs a carrier
relationship; a missed overbill costs a few hundred dollars.

## Why there is no model in the money path

Extraction from messy scans is a real problem and a language model may eventually help
with it. It is not allowed anywhere near the arithmetic or the verdict, because a
confidently wrong dollar figure is worse than no audit at all. The engine is a pure
function of three typed documents; the eval re-checks every number against figures
written by hand.

When extraction arrives it goes behind `extract(pdf): unknown`, at the edge, feeding a
parser that either produces a typed document or rejects it — and it will be scored on
per-field recall before anyone trusts it.

## Sample corpus (deliberately loaded)

Ten loads, one brokerage, ten different carriers, each exercising a different rule:

| Load | Failure mode | At risk |
| --- | --- | --- |
| MG-4471 | clean — the control | $0.00 |
| MG-4472 | detention overbilled on rate, hours and cap | $187.50 |
| MG-4473 | liftgate nobody authorised | $185.00 |
| MG-4474 | lumper with no receipt → **hold** | $175.00 |
| MG-4475 | duplicate submission of a paid invoice | $2,420.00 |
| MG-4476 | POD with no release time → **hold** | $225.00 |
| MG-4477 | TONU on a load that delivered | $200.00 |
| MG-4478 | the clock argument (early arrival) | $220.00 |
| MG-4479 | fuel surcharge on an all-in rate | $312.00 |
| MG-4480 | rate con silent on detention → **hold** | $240.00 |

**$4,164.50 at risk on $21,103.25 invoiced.** Do not scale that percentage. The corpus
is a test suite, not a survey — it contains one example of each failure mode on purpose.
The honest claim is that the engine finds a failure when one exists, and proves it.

## Eval

```
npm run eval

  load      verdict        invoiced    approved     at risk   result
  MG-4471  clean          $2,450.00   $2,450.00       $0.00   pass
  ...
  Lines exact:  18/18
  Loads exact:  10/10
  Portfolio:    $21,103.25 invoiced · $3,524.50 recoverable · $640.00 held
```

The expected files were written from the printed PDFs, so the eval is a genuine
cross-check between two independent arithmetic paths (Python generator, TypeScript
engine) rather than a mirror.

## Data and the email gate

The first three evidence packets are open; the other seven unlock with an email. Leads
are written to `public.marginguard_leads` in Supabase when `SUPABASE_URL` and
`SUPABASE_SERVICE_ROLE_KEY` are set, and otherwise appended to `.data/leads.jsonl` (or a
log line on a read-only filesystem). The table is created and has RLS enabled with no
anonymous policies; only the server-side key can write to it.

```sql
-- already applied to project fzhijcwzurdrphrxokjp (public schema)
create table public.marginguard_leads (
  id uuid primary key default gen_random_uuid(),
  email text not null,
  company text,
  loads_per_month text,
  source text not null default 'free-audit',
  unlocked_at timestamptz not null default now(),
  user_agent text
);
alter table public.marginguard_leads enable row level security;
```

To switch it on, add both environment variables in Vercel → Project → Settings →
Environment Variables, then redeploy. Without them the app still works end to end; the
lead simply lands in the function log.

## What this build deliberately does not do

- No PDF upload or extraction (typed ingestion seam only — see `src/lib/domain.ts`).
- No automatic sending. Every letter is a draft a human sends.
- No ERP sync, no inbox watcher, no Slack cards, no carrier scorecards. Those are
  features of a business that has customers.
- No cross-brokerage "detention index". That dataset does not exist yet; claiming it
  would be the least honest thing on the page.

## Built from a board, then grilled

`docs/board-report.html` is the advisers session (Pocock, Traversy, Palafox, Tech With
Tim) that shaped this. The decisions it drove:

- Pocock → one deep module, integer cents, a discriminated union with a distinct
  **hold** state, property-style invariants, no rules in SQL.
- Traversy → one page, one number, ship the seeded corpus rather than waiting on
  extraction.
- Palafox → citation per line, human-in-the-loop, never send autonomously, take the
  5–50 broker shops the forward-deployed-engineer model cannot afford.
- Tim → a hand-verified golden set and per-field truth before any UI.

The grill also cut three claims from the brief: the invented 2–5% margin figure, the
unmeasured "12 minutes to 30 seconds", and the mixed US/UK pricing. US-only, integer
cents, and an explicit warning not to extrapolate the sample percentage.

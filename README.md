# MarginGuard

The inbox watcher for carrier invoices. One forwarding rule from a freight
brokerage's billing inbox; every carrier invoice is matched three ways against
its rate confirmation and signed POD; a card lands in Slack or Teams naming the
mismatch, the clause and the number, with a dispute draft one click away.

**Live:** https://marginguard-ruby.vercel.app

Paid from day one. No free audit, no trial, no simulated delivery.

## What runs

| Surface | Route | What it does |
| --- | --- | --- |
| Pitch | `/` | One forwarding rule → cards in chat. Pricing, guarantee, the rules. |
| Queue | `/queue` | Every card: open ones first, with the amount at risk and the flagged lines. |
| Card | `/cards/[loadNumber]` | The evidence packet: line verdicts, cited clause and timestamps, the arithmetic, the dispute draft, the audit trail. Decide approve / short-pay / dispute / hold. |
| Watch notes | `/watch` | Carrier × lane × charge memory, with annual-only scorecards and CSV export. |
| Inbox | `/inbox` | Every email that reached the forwarding address and what happened to it. |
| Setup | `/setup` | Live integration status. A missing key is stated, not hidden. |
| Account | `/account` | Plan, invoice reference, inbound address, cancellation. |
| Pricing | `/pricing` | Monthly ($299 / $799 / $1,999) and annual at ten months, plus the guarantee. |
| Invoices | `/admin` | Owner-only: mark an invoice paid and access turns on. |
| Rules | `/method` | The nine deterministic rules and why each exists. |

## The mechanism

- **Ingest** — `POST /api/inbound/resend` verifies the Svix signature, resolves
  the tenant from the recipient address, downloads the attachments and reads
  them. Every branch writes an `mg_intakes` row, so a silent failure is visible
  on `/inbox`.
- **Extract** — Gemini 2.5 Flash turns the PDFs into typed fields (a JSON
  contract in `src/lib/extract.ts`). OpenRouter is the fallback for a text
  layer. No model ever does arithmetic.
- **Match** — `src/lib/match.ts`, nine rules over integer cents, deterministic.
  Four verdicts per line: approve, short-pay, dispute, hold.
- **Card** — `mg_cards` stores the engine output as JSONB, so the packet is
  reproducible months later. One decision per card, written with its event.
- **Remember** — every caught charge and every human waiver upserts
  `mg_watch_notes` on (carrier, lane, charge). `pgvector` is enabled when the
  extension exists, ready for similarity recall; exact matching is what ships.

## Money

Core $299/mo · Growth $799/mo · Desk $1,999/mo. Annual is ten months' price and
unlocks the 12-month back-audit, the accounting CSV export and the carrier
scorecards. Billing is invoice-first: signup issues a reference (`MG-2026-XXXX`),
the owner marks it paid on `/admin`, and `hasAccess()` reads the period end from
Postgres. Card checkout is a configuration change, not a rebuild.

The 30-day guarantee: if the account does not catch three times the monthly fee
in unapproved charges in its first 30 days, the month is refunded.

## Setup

```bash
cp .env.example .env.local     # fill in DATABASE_URL first
npm install
npm run db:migrate             # applies db/schema.sql, idempotent
npm run seed                   # ten sample loads as the demo tenant
npm run dev
```

`npm run smoke` creates a test account with an active annual plan, decides one
card and prints a session cookie — useful for curling the signed-in surface.

## Checks

```bash
npm run typecheck   # tsc --noEmit
npm test            # 36 unit tests
npm run eval        # 10/10 loads, 18/18 lines exact against hand-checked figures
npm run build
```

## Honest limits

- Extraction and chat delivery cannot be exercised without real keys; the code
  paths are written, the failure modes are explicit, and nothing is faked.
- `databaseUrl()` absent means no accounts: this build refuses to create one it
  cannot keep.
- Accessorial pass-through to the shipper is a different question from
  payability to the carrier, and needs contract data this app does not have.

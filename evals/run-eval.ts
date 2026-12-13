/**
 * Eval harness over the hand-verified ground truth in evals/expected/.
 *
 * This is the honest scoreboard: the expected files were written from the
 * printed documents by hand, so an engine change that looks right but changes
 * a dollar figure shows up here as a regression.
 *
 * Run: npm run eval
 */
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

import { CORPUS } from '../src/lib/corpus';
import { matchLoad, partitionHolds } from '../src/lib/match';
import { formatUsd } from '../src/lib/money';
import { summarise } from '../src/lib/summary';
import type { LineVerdict, LoadAudit } from '../src/lib/domain';

type ExpectedLine = {
  lineNo: number;
  kind: string;
  status: string;
  allowedCents?: number;
  varianceCents?: number;
  heldCents?: number;
  rule?: string;
};

type ExpectedFixture = {
  loadNumber: string;
  verdict: string;
  totals: {
    invoicedCents: number;
    approvedCents: number;
    recoverableCents: number;
    heldCents: number;
    atRiskCents: number;
  };
  lines: ExpectedLine[];
};

const EXPECTED_DIR = join(process.cwd(), 'evals', 'expected');

/** The eval compares raw integers; formatting is only for the report. */
const usd = (value: number) => formatUsd(value as never);

function loadExpected(): ExpectedFixture[] {
  return readdirSync(EXPECTED_DIR)
    .filter((file) => file.endsWith('.json'))
    .sort()
    .map((file) => JSON.parse(readFileSync(join(EXPECTED_DIR, file), 'utf8')) as ExpectedFixture);
}

function verdictRule(line: LineVerdict): string | undefined {
  return 'rule' in line ? line.rule : undefined;
}

function verdictAmount(line: LineVerdict): number | undefined {
  if (line.status === 'shortPay' || line.status === 'dispute') return line.varianceCents;
  if (line.status === 'needsEvidence') return line.heldCents;
  return undefined;
}

let failures = 0;
let lineChecks = 0;
let linePasses = 0;
let dollarsChecked = 0;
let dollarsExact = 0;

function fail(message: string): void {
  failures += 1;
  console.log(`  ✗ ${message}`);
}

const expected = loadExpected();
const audits = new Map<string, LoadAudit>();
for (const load of CORPUS) {
  audits.set(
    load.loadNumber,
    matchLoad({
      rateCon: load.rateCon,
      invoice: load.invoice,
      pod: load.pod,
      priorInvoices: load.priorInvoices,
    }),
  );
}

console.log('\nMarginGuard — three-way match eval\n');
console.log('  load      verdict        invoiced    approved     at risk   result');
console.log('  ' + '─'.repeat(72));

for (const fixture of expected) {
  const audit = audits.get(fixture.loadNumber);
  if (!audit) {
    fail(`${fixture.loadNumber}: no audit produced`);
    continue;
  }

  const totalFields: (keyof ExpectedFixture['totals'])[] = [
    'invoicedCents',
    'approvedCents',
    'recoverableCents',
    'heldCents',
    'atRiskCents',
  ];
  let loadOk = audit.verdict === fixture.verdict;
  for (const field of totalFields) {
    if (audit.totals[field] !== fixture.totals[field]) {
      loadOk = false;
    }
  }
  if (!partitionHolds(audit)) {
    loadOk = false;
  }

  for (const expectedLine of fixture.lines) {
    lineChecks += 1;
    const actual = audit.lines.find((line) => line.lineNo === expectedLine.lineNo);
    if (!actual) {
      fail(`${fixture.loadNumber} line ${expectedLine.lineNo}: missing`);
      continue;
    }
    const problems: string[] = [];
    if (actual.status !== expectedLine.status) {
      problems.push(`status ${actual.status} ≠ ${expectedLine.status}`);
    }
    if (expectedLine.allowedCents !== undefined && 'allowedCents' in actual && actual.allowedCents !== expectedLine.allowedCents) {
      problems.push(`allowed ${usd(actual.allowedCents)} ≠ ${usd(expectedLine.allowedCents)}`);
    }
    if (expectedLine.varianceCents !== undefined && 'varianceCents' in actual && actual.varianceCents !== expectedLine.varianceCents) {
      problems.push(`variance ${usd(actual.varianceCents)} ≠ ${usd(expectedLine.varianceCents)}`);
    }
    if (expectedLine.heldCents !== undefined && 'heldCents' in actual && actual.heldCents !== expectedLine.heldCents) {
      problems.push(`held ${usd(actual.heldCents)} ≠ ${usd(expectedLine.heldCents)}`);
    }
    if (expectedLine.rule !== undefined && verdictRule(actual) !== expectedLine.rule) {
      problems.push(`rule ${verdictRule(actual) ?? '—'} ≠ ${expectedLine.rule}`);
    }
    if (problems.length === 0) {
      linePasses += 1;
      const amount = verdictAmount(actual);
      if (amount !== undefined) {
        dollarsChecked += amount;
        dollarsExact += amount;
      }
    } else {
      loadOk = false;
      fail(`${fixture.loadNumber} line ${expectedLine.lineNo}: ${problems.join('; ')}`);
    }
  }

  console.log(
    `  ${fixture.loadNumber}  ${audit.verdict.padEnd(13)} ${formatUsd(audit.totals.invoicedCents).padStart(10)} ` +
      `${formatUsd(audit.totals.approvedCents).padStart(11)} ${formatUsd(audit.totals.atRiskCents).padStart(11)}   ${
        loadOk ? 'pass' : 'FAIL'
      }`,
  );
}

const summary = summarise([...audits.values()]);
console.log('  ' + '─'.repeat(72));
console.log(`  Lines exact:  ${linePasses}/${lineChecks}`);
console.log(`  Loads exact:  ${expected.filter((fixture) => {
  const audit = audits.get(fixture.loadNumber);
  if (!audit || audit.verdict !== fixture.verdict) return false;
  return (['invoicedCents', 'approvedCents', 'recoverableCents', 'heldCents', 'atRiskCents'] as const).every(
    (field) => audit.totals[field] === fixture.totals[field],
  );
}).length}/${expected.length}`);
console.log(
  `  Portfolio:    ${formatUsd(summary.totals.invoicedCents)} invoiced · ` +
    `${formatUsd(summary.totals.recoverableCents)} recoverable · ${formatUsd(summary.totals.heldCents)} held`,
);
console.log(`  Failures:     ${failures}\n`);

if (failures > 0) {
  process.exit(1);
}

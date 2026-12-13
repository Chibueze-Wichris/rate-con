import { auditCorpus, findLoad } from '@/lib/corpus';
import { logEvent, recordWatchNotes, upsertCard } from '@/lib/cards';
import { watchSeeds } from '@/lib/watch';

/**
 * Materialises the ten-load sample corpus as the demo tenant: cards visible to
 * every signed-in account, plus the watch notes those cards would have
 * generated. Safe to re-run — cards and notes are keyed, not appended.
 */
async function main() {
  if (!process.env.DATABASE_URL) {
    console.error('DATABASE_URL is not set.');
    process.exit(1);
  }

  const audits = auditCorpus();
  let created = 0;

  for (const audit of audits) {
    const load = findLoad(audit.loadNumber);
    if (!load) continue;

    const origin = `${load.rateCon.stops[0]?.city}, ${load.rateCon.stops[0]?.state}`;
    const last = load.rateCon.stops[load.rateCon.stops.length - 1];
    const dest = `${last?.city}, ${last?.state}`;

    const result = await upsertCard({
      userId: null,
      loadNumber: audit.loadNumber,
      carrier: load.rateCon.carrier.name,
      origin,
      dest,
      invoiceCents: audit.totals.invoicedCents,
      atRiskCents: audit.totals.atRiskCents,
      verdict: audit.verdict,
      payload: { audit },
    });

    if (result.created) {
      created += 1;
      await logEvent({ cardId: result.card.id, actor: null, action: 'caught', note: 'seeded demo tenant' });
      await recordWatchNotes(null, watchSeeds(audit, { carrier: load.rateCon.carrier.name, origin, dest }, 'caught'));
    }
  }

  console.log(`Seeded ${created} new demo cards (${audits.length - created} already present) across ${audits.length} loads.`);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});

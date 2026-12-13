import { getViewer } from '@/lib/auth/guards';
import { listCards } from '@/lib/cards';
import { findLoad } from '@/lib/corpus';
import { draftDispute } from '@/lib/dispute';

export async function GET() {
  const viewer = await getViewer();
  if (!viewer) return new Response('Sign in to download drafts.', { status: 401 });
  if (!viewer.access) return new Response('An active subscription is required.', { status: 402 });

  const cards = await listCards(viewer.user.id);
  const blocks: string[] = [
    'MARGINGUARD — DISPUTE DRAFTS',
    'Drafts only. Nothing here has been sent. Review each letter before it leaves your desk.',
    '='.repeat(78),
    '',
  ];

  for (const card of cards) {
    if (card.atRiskCents === 0) continue;
    const load = findLoad(card.loadNumber);
    const draft = draftDispute(card.payload.audit, {
      broker: load?.rateCon.broker ?? { name: 'Northbridge Freight Solutions LLC', mcNumber: 'MC-118420' },
    });
    blocks.push(
      `LOAD ${card.loadNumber} · ${card.carrier} · invoice ${card.payload.audit.invoiceNumber}`,
      `Subject: ${draft.subject}`,
      '-'.repeat(78),
      draft.body,
      '',
      '='.repeat(78),
      '',
    );
  }

  return new Response(blocks.join('\n'), {
    headers: {
      'Content-Type': 'text/plain; charset=utf-8',
      'Content-Disposition': 'attachment; filename="marginguard-dispute-drafts.txt"',
      'Cache-Control': 'no-store',
    },
  });
}

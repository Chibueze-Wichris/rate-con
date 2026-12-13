'use server';

import { headers } from 'next/headers';
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';

import { requireAccess } from '@/lib/auth/guards';
import { decideCard, getCard, logEvent, markSlackPosted, recordWatchNotes, type CardStatus } from '@/lib/cards';
import { deliverCard } from '@/lib/slack';
import { watchSeeds, type WatchAction } from '@/lib/watch';

const DECISIONS: readonly CardStatus[] = ['approved', 'short_paid', 'disputed', 'held'];

export async function decideCardAction(formData: FormData): Promise<void> {
  const viewer = await requireAccess('/queue');

  const cardId = String(formData.get('cardId') ?? '');
  const action = String(formData.get('action') ?? '');
  const note = String(formData.get('note') ?? '').slice(0, 500);

  if (!DECISIONS.includes(action as CardStatus)) redirect('/queue');

  const card = await getCard(viewer.user.id, String(formData.get('loadNumber') ?? ''));
  if (!card || card.id !== cardId) redirect('/queue');

  const updated = await decideCard({ cardId, actor: viewer.user.id, action: action as CardStatus, note: note || null });
  if (!updated) redirect(`/cards/${card.loadNumber}?error=already-decided`);

  await recordWatchNotes(
    card.userId,
    watchSeeds(
      card.payload.audit,
      { carrier: card.carrier, origin: card.origin ?? '', dest: card.dest ?? '' },
      action as WatchAction,
    ),
  );

  revalidatePath('/queue');
  revalidatePath('/watch');
  redirect(`/cards/${card.loadNumber}?decided=${action}`);
}

export async function sendCardToChatAction(formData: FormData): Promise<void> {
  const viewer = await requireAccess('/queue');

  const card = await getCard(viewer.user.id, String(formData.get('loadNumber') ?? ''));
  if (!card) redirect('/queue');

  const headerBag = await headers();
  const origin = headerBag.get('origin') || process.env.NEXT_PUBLIC_SITE_URL || 'https://marginguard-ruby.vercel.app';

  const delivery = await deliverCard(card, origin);

  if (!delivery.ok) {
    const reason = `${delivery.transport}: ${delivery.error ?? 'delivery failed'}`.slice(0, 160);
    redirect(`/cards/${card.loadNumber}?delivery=${encodeURIComponent(reason)}`);
  }

  await markSlackPosted(card.id);
  await logEvent({ cardId: card.id, actor: viewer.user.id, action: 'slack_posted', note: delivery.transport });
  redirect(`/cards/${card.loadNumber}?delivery=sent`);
}

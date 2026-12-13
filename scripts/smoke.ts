import { hashPassword } from '@/lib/auth/password';
import { hashSessionToken, newSessionToken } from '@/lib/auth/session';
import { getStore } from '@/lib/auth/store';
import { cardEvents, decideCard, getCard, listCards, listWatchNotes, recordWatchNotes } from '@/lib/cards';
import { periodEndFrom } from '@/lib/billing/entitlement';
import { newInvoiceRef } from '@/lib/billing/plans';
import { watchSeeds } from '@/lib/watch';

/**
 * End-to-end check against a real database: create an account, activate an
 * annual plan, mint a session, then decide a card and read the watch notes
 * back. Prints the cookie so the HTTP surface can be curled with it.
 *
 *   DATABASE_URL=… npm run smoke
 */
async function main() {
  if (!process.env.DATABASE_URL) {
    console.error('DATABASE_URL is not set.');
    process.exit(1);
  }

  const email = process.env.SMOKE_EMAIL ?? 'smoke@northbridge.test';
  const password = process.env.SMOKE_PASSWORD ?? 'smoke-password-2026';
  const store = await getStore();

  let user = await store.findUserByEmail(email);
  if (!user) {
    user = await store.createUser({
      email,
      passwordHash: await hashPassword(password),
      company: 'Northbridge Freight Solutions LLC',
      contactName: 'Smoke Test',
      mcNumber: 'MC-118420',
    });
  }
  if (!user) throw new Error('could not create the smoke account');

  const subscriptions = await store.listSubscriptions(user.id);
  let subscription = subscriptions.find((entry) => entry.status === 'active' || entry.status === 'pending_payment');
  if (!subscription) {
    subscription = await store.openInvoice({
      userId: user.id,
      plan: 'core',
      cadence: 'annual',
      amountCents: 299_000,
      invoiceRef: newInvoiceRef(),
    });
  }
  if (subscription.status !== 'active') {
    subscription = (await store.activateSubscription(subscription.id, periodEndFrom(new Date(), 365))) ?? subscription;
  }

  const token = newSessionToken();
  await store.createSession({
    userId: user.id,
    tokenHash: hashSessionToken(token),
    expiresAt: new Date(Date.now() + 24 * 3600 * 1000),
  });

  const cards = await listCards(user.id);
  const target = cards.find((card) => card.status === 'open' && card.atRiskCents > 0);
  let decision = 'no open card to decide';

  if (target) {
    const decided = await decideCard({ cardId: target.id, actor: user.id, action: 'disputed', note: 'smoke test' });
    if (decided) {
      await recordWatchNotes(
        decided.userId,
        watchSeeds(
          decided.payload.audit,
          { carrier: decided.carrier, origin: decided.origin ?? '', dest: decided.dest ?? '' },
          'disputed',
        ),
      );
      decision = `${decided.loadNumber} → ${decided.status}`;
    }
  }

  const notes = await listWatchNotes(user.id);
  const events = target ? await cardEvents(target.id) : [];
  const reread = target ? await getCard(user.id, target.loadNumber) : null;

  console.log(
    JSON.stringify(
      {
        email,
        password,
        cookie: `mg_session=${token}`,
        subscription: { status: subscription.status, cadence: subscription.cadence, invoice: subscription.invoiceRef },
        cards: cards.length,
        open: cards.filter((card) => card.status === 'open').length,
        decision,
        rereadStatus: reread?.status ?? null,
        events: events.map((event) => event.action),
        watchNotes: notes.length,
        topNote: notes[0] ?? null,
      },
      null,
      2,
    ),
  );
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});

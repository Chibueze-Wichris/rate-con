import { one, sql } from '@/lib/db';
import type { LoadAudit } from '@/lib/domain';
import type { WatchSeed, WatchSummary } from '@/lib/watch';

export type CardStatus = 'open' | 'approved' | 'short_paid' | 'disputed' | 'held';

export type Card = {
  id: string;
  userId: string | null;
  loadNumber: string;
  carrier: string;
  origin: string | null;
  dest: string | null;
  invoiceCents: number;
  atRiskCents: number;
  verdict: string;
  status: CardStatus;
  payload: { audit: LoadAudit };
  slackPostedAt: Date | null;
  receivedAt: Date;
  decidedAt: Date | null;
  decidedBy: string | null;
};

type CardRow = {
  id: string;
  user_id: string | null;
  load_number: string;
  carrier: string;
  origin: string | null;
  dest: string | null;
  invoice_cents: number;
  at_risk_cents: number;
  verdict: string;
  status: CardStatus;
  payload: { audit: LoadAudit };
  slack_posted_at: Date | null;
  received_at: Date;
  decided_at: Date | null;
  decided_by: string | null;
};

const CARD_COLUMNS = `id, user_id, load_number, carrier, origin, dest, invoice_cents, at_risk_cents,
  verdict, status, payload, slack_posted_at, received_at, decided_at, decided_by`;

function toCard(row: CardRow): Card {
  return {
    id: row.id,
    userId: row.user_id,
    loadNumber: row.load_number,
    carrier: row.carrier,
    origin: row.origin,
    dest: row.dest,
    invoiceCents: row.invoice_cents,
    atRiskCents: row.at_risk_cents,
    verdict: row.verdict,
    status: row.status,
    payload: row.payload,
    slackPostedAt: row.slack_posted_at,
    receivedAt: row.received_at,
    decidedAt: row.decided_at,
    decidedBy: row.decided_by,
  };
}

/**
 * A card is visible to its owner, or to everyone when it belongs to the
 * seeded demo tenant (user_id is null).
 */
export async function listCards(userId: string): Promise<Card[]> {
  const rows = await sql<CardRow>(
    `select ${CARD_COLUMNS} from mg_cards
      where user_id = $1 or user_id is null
      order by (status = 'open') desc, received_at desc
      limit 100`,
    [userId],
  );
  return rows.map(toCard);
}

export async function getCard(userId: string, loadNumber: string): Promise<Card | null> {
  const row = await one<CardRow>(
    `select ${CARD_COLUMNS} from mg_cards
      where load_number = $1 and (user_id = $2 or user_id is null)
      order by (user_id is not null) desc
      limit 1`,
    [loadNumber, userId],
  );
  return row ? toCard(row) : null;
}

export async function getCardById(id: string): Promise<Card | null> {
  const row = await one<CardRow>(`select ${CARD_COLUMNS} from mg_cards where id = $1`, [id]);
  return row ? toCard(row) : null;
}

export async function openCardCount(userId: string): Promise<number> {
  const row = await one<{ count: string }>(
    `select count(*)::text as count from mg_cards where (user_id = $1 or user_id is null) and status = 'open'`,
    [userId],
  );
  return row ? Number(row.count) : 0;
}

type NewCard = {
  userId: string | null;
  loadNumber: string;
  carrier: string;
  origin: string | null;
  dest: string | null;
  invoiceCents: number;
  atRiskCents: number;
  verdict: string;
  payload: { audit: LoadAudit };
};

/** Insert if this tenant has not seen the load before. Returns the card. */
export async function upsertCard(card: NewCard): Promise<{ card: Card; created: boolean }> {
  const row = await one<CardRow>(
    `insert into mg_cards (user_id, load_number, carrier, origin, dest, invoice_cents, at_risk_cents, verdict, payload)
     values ($1, $2, $3, $4, $5, $6, $7, $8, $9)
     on conflict (coalesce(user_id::text, 'demo'), load_number) do nothing
     returning ${CARD_COLUMNS}`,
    [
      card.userId,
      card.loadNumber,
      card.carrier,
      card.origin,
      card.dest,
      card.invoiceCents,
      card.atRiskCents,
      card.verdict,
      JSON.stringify(card.payload),
    ],
  );
  if (row) return { card: toCard(row), created: true };

  const existing = await one<CardRow>(
    `select ${CARD_COLUMNS} from mg_cards
      where load_number = $1 and coalesce(user_id::text, 'demo') = coalesce($2::text, 'demo')`,
    [card.loadNumber, card.userId],
  );
  if (!existing) throw new Error('card upsert lost its row');
  return { card: toCard(existing), created: false };
}

export async function logEvent(input: {
  cardId: string;
  actor: string | null;
  action: string;
  note?: string | null;
}): Promise<void> {
  await sql(`insert into mg_card_events (card_id, actor, action, note) values ($1, $2, $3, $4)`, [
    input.cardId,
    input.actor,
    input.action,
    input.note ?? null,
  ]);
}

export async function cardEvents(cardId: string) {
  return sql<{ action: string; note: string | null; created_at: Date; email: string | null }>(
    `select e.action, e.note, e.created_at, u.email
       from mg_card_events e left join mg_users u on u.id = e.actor
      where e.card_id = $1
      order by e.created_at asc
      limit 40`,
    [cardId],
  );
}

/**
 * One statement so a decision cannot half-apply: the update and its audit
 * trail either both land or neither does.
 */
export async function decideCard(input: {
  cardId: string;
  actor: string;
  action: CardStatus;
  note?: string | null;
}): Promise<Card | null> {
  const rows = await sql<CardRow>(
    `with updated as (
       update mg_cards
          set status = $2, decided_at = now(), decided_by = $3
        where id = $1 and (user_id = $3 or user_id is null)
        returning ${CARD_COLUMNS}
     ), logged as (
       insert into mg_card_events (card_id, actor, action, note)
       select id, $3, $2, $4 from updated
     )
     select * from updated`,
    [input.cardId, input.action, input.actor, input.note ?? null],
  );
  const row = rows[0];
  return row ? toCard(row) : null;
}

/** Upsert the lane memory for every flagged line on a card. */
export async function recordWatchNotes(userId: string | null, seeds: readonly WatchSeed[]): Promise<void> {
  for (const seed of seeds) {
    await sql(
      `insert into mg_watch_notes
         (user_id, carrier, origin, dest, charge_kind, occurrences, at_risk_cents, last_action, last_load, last_seen)
       values ($1, $2, $3, $4, $5, 1, $6, $7, $8, now())
       on conflict (coalesce(user_id::text, 'demo'), lower(carrier), origin, dest, charge_kind)
       do update set
         occurrences = mg_watch_notes.occurrences
           + case when mg_watch_notes.last_load is distinct from excluded.last_load then 1 else 0 end,
         at_risk_cents = mg_watch_notes.at_risk_cents
           + case when mg_watch_notes.last_load is distinct from excluded.last_load then excluded.at_risk_cents else 0 end,
         last_action = excluded.last_action,
         last_load = excluded.last_load,
         last_seen = now()`,
      [
        userId,
        seed.carrier,
        seed.origin,
        seed.dest,
        seed.chargeKind,
        seed.atRiskCents,
        seed.action,
        seed.loadNumber,
      ],
    );
  }
}

export async function listWatchNotes(userId: string): Promise<WatchSummary[]> {
  const rows = await sql<{
    carrier: string;
    origin: string;
    dest: string;
    charge_kind: string;
    occurrences: number;
    at_risk_cents: number;
    last_action: string;
    last_load: string | null;
    last_seen: Date;
  }>(
    `select carrier, origin, dest, charge_kind, occurrences, at_risk_cents, last_action, last_load, last_seen
       from mg_watch_notes
      where user_id = $1 or user_id is null
      order by occurrences desc, last_seen desc
      limit 200`,
    [userId],
  );
  return rows.map((row) => ({
    carrier: row.carrier,
    origin: row.origin,
    dest: row.dest,
    chargeKind: row.charge_kind,
    occurrences: row.occurrences,
    atRiskCents: row.at_risk_cents,
    lastAction: row.last_action,
    lastLoad: row.last_load,
    lastSeen: row.last_seen,
  }));
}

export async function recordIntake(input: {
  userId: string | null;
  providerId?: string | null;
  fromAddress?: string | null;
  subject?: string | null;
  attachments: number;
  status: 'received' | 'extracted' | 'matched' | 'rejected' | 'failed';
  detail?: string | null;
  cardId?: string | null;
}): Promise<void> {
  await sql(
    `insert into mg_intakes (user_id, provider_id, from_address, subject, attachment_count, status, detail, card_id)
     values ($1, $2, $3, $4, $5, $6, $7, $8)`,
    [
      input.userId,
      input.providerId ?? null,
      input.fromAddress ?? null,
      input.subject ?? null,
      input.attachments,
      input.status,
      input.detail ?? null,
      input.cardId ?? null,
    ],
  );
}

export async function listIntakes(userId: string) {
  return sql<{
    from_address: string | null;
    subject: string | null;
    status: string;
    detail: string | null;
    attachment_count: number;
    received_at: Date;
  }>(
    `select from_address, subject, status, detail, attachment_count, received_at
       from mg_intakes where user_id = $1 or user_id is null
      order by received_at desc limit 50`,
    [userId],
  );
}

export async function markSlackPosted(cardId: string): Promise<void> {
  await sql(`update mg_cards set slack_posted_at = now() where id = $1`, [cardId]);
}

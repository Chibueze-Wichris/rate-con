-- MarginGuard — accounts, sessions and invoicing.
--
-- This runs against any Postgres 13+ (Supabase included). It is idempotent:
-- re-running it is safe. Apply with `npm run db:migrate` and a DATABASE_URL.
--
-- The app connects with the database owner role over DATABASE_URL, so row
-- level security is belt and braces: it stops anon/authenticated PostgREST
-- keys from reading password hashes or invoices if the schema is ever
-- exposed through Supabase's REST API.

create table if not exists mg_users (
  id            uuid primary key default gen_random_uuid(),
  email         text not null unique,
  password_hash text not null,
  company       text,
  contact_name  text,
  mc_number     text,
  role          text not null default 'member' check (role in ('member', 'admin')),
  created_at    timestamptz not null default now(),
  last_login_at timestamptz
);

create table if not exists mg_sessions (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null references mg_users (id) on delete cascade,
  token_hash text not null unique,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null,
  ip         text,
  user_agent text
);

create index if not exists mg_sessions_user_idx on mg_sessions (user_id);
create index if not exists mg_sessions_expiry_idx on mg_sessions (expires_at);

create table if not exists mg_subscriptions (
  id                 uuid primary key default gen_random_uuid(),
  user_id            uuid not null references mg_users (id) on delete cascade,
  plan               text not null check (plan in ('core', 'growth', 'desk')),
  cadence            text not null default 'monthly' check (cadence in ('monthly', 'annual')),
  status             text not null check (status in ('pending_payment', 'active', 'past_due', 'canceled')),
  amount_cents       integer not null check (amount_cents > 0),
  invoice_ref        text,
  created_at         timestamptz not null default now(),
  activated_at       timestamptz,
  current_period_end timestamptz,
  canceled_at        timestamptz
);

create index if not exists mg_subscriptions_user_idx on mg_subscriptions (user_id);

-- One open invoice per account: choosing a second plan while the first is
-- unpaid asks you to finish paying, it does not queue a second invoice.
create unique index if not exists mg_subscriptions_pending_key
  on mg_subscriptions (user_id) where status = 'pending_payment';

alter table mg_users enable row level security;
alter table mg_sessions enable row level security;
alter table mg_subscriptions enable row level security;

-- ---------------------------------------------------------------- pipeline
-- Seeded demo tenant cards carry user_id = null and are visible to every
-- signed-in account; a real tenant's cards carry their user id.

create table if not exists mg_cards (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid references mg_users (id) on delete cascade,
  load_number   text not null,
  carrier       text not null,
  origin        text,
  dest          text,
  invoice_cents integer not null,
  at_risk_cents integer not null,
  verdict       text not null,
  status        text not null default 'open'
                check (status in ('open', 'approved', 'short_paid', 'disputed', 'held')),
  payload       jsonb not null,
  slack_posted_at timestamptz,
  received_at   timestamptz not null default now(),
  decided_at    timestamptz,
  decided_by    uuid references mg_users (id) on delete set null
);

create unique index if not exists mg_cards_tenant_load
  on mg_cards (coalesce(user_id::text, 'demo'), load_number);
create index if not exists mg_cards_queue_idx on mg_cards (status, received_at desc);

create table if not exists mg_card_events (
  id         uuid primary key default gen_random_uuid(),
  card_id    uuid not null references mg_cards (id) on delete cascade,
  actor      uuid references mg_users (id) on delete set null,
  action     text not null,
  note       text,
  created_at timestamptz not null default now()
);

create index if not exists mg_card_events_card_idx on mg_card_events (card_id, created_at desc);

-- The institutional memory. One row per (tenant, carrier, lane, charge kind).
create table if not exists mg_watch_notes (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid references mg_users (id) on delete cascade,
  carrier      text not null,
  origin       text not null default '',
  dest         text not null default '',
  charge_kind  text not null,
  occurrences  integer not null default 1,
  at_risk_cents integer not null default 0,
  last_action  text not null,
  last_load    text,
  last_seen    timestamptz not null default now(),
  created_at   timestamptz not null default now()
);

create unique index if not exists mg_watch_notes_key
  on mg_watch_notes (coalesce(user_id::text, 'demo'), lower(carrier), origin, dest, charge_kind);
create index if not exists mg_watch_notes_recent_idx on mg_watch_notes (last_seen desc);

-- pgvector is optional: the exact-match note is what the product promises,
-- embeddings are the upgrade path for "find me a charge like this one".
do $$
begin
  create extension if not exists vector;
  alter table mg_watch_notes add column if not exists embedding vector(768);
exception
  when others then null;
end $$;

create table if not exists mg_intakes (
  id               uuid primary key default gen_random_uuid(),
  user_id          uuid references mg_users (id) on delete cascade,
  provider_id      text,
  from_address     text,
  subject          text,
  attachment_count integer not null default 0,
  status           text not null
                   check (status in ('received', 'extracted', 'matched', 'rejected', 'failed')),
  detail           text,
  card_id          uuid references mg_cards (id) on delete set null,
  received_at      timestamptz not null default now()
);

create index if not exists mg_intakes_recent_idx on mg_intakes (received_at desc);

-- Older installs of mg_users predate the inbound address.
alter table mg_users add column if not exists inbound_slug text;
create unique index if not exists mg_users_inbound_slug on mg_users (inbound_slug)
  where inbound_slug is not null;

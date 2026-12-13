import { Pool, type PoolClient } from 'pg';

import { sslFor as sslForUrl } from '@/lib/db';

import type { PlanId, Role, Store, StoredUser, Subscription, SubscriptionStatus, User } from './store';

type UserRow = {
  id: string;
  email: string;
  password_hash: string;
  company: string | null;
  contact_name: string | null;
  mc_number: string | null;
  role: Role;
  created_at: Date;
  last_login_at: Date | null;
};

type SubscriptionRow = {
  id: string;
  user_id: string;
  plan: PlanId;
  cadence: 'monthly' | 'annual';
  status: SubscriptionStatus;
  amount_cents: number;
  invoice_ref: string | null;
  created_at: Date;
  activated_at: Date | null;
  current_period_end: Date | null;
  canceled_at: Date | null;
};

const globalPool = globalThis as unknown as { __mgPool?: { url: string; pool: Pool } };

const sslFor = (url: string) => sslForUrl(url);

function poolFor(url: string): Pool {
  if (globalPool.__mgPool?.url === url) return globalPool.__mgPool.pool;
  const pool = new Pool({
    connectionString: url,
    max: 3,
    idleTimeoutMillis: 10_000,
    connectionTimeoutMillis: 8_000,
    ssl: sslFor(url),
    application_name: 'marginguard',
  });
  globalPool.__mgPool = { url, pool };
  return pool;
}

function toUser(row: UserRow): StoredUser {
  return {
    id: row.id,
    email: row.email,
    passwordHash: row.password_hash,
    company: row.company,
    contactName: row.contact_name,
    mcNumber: row.mc_number,
    role: row.role,
    createdAt: row.created_at,
    lastLoginAt: row.last_login_at,
  };
}

function withoutSecret(user: StoredUser): User {
  const { passwordHash: _ignored, ...rest } = user;
  return rest;
}

function toSubscription(row: SubscriptionRow): Subscription {
  return {
    id: row.id,
    userId: row.user_id,
    plan: row.plan,
    cadence: row.cadence,
    status: row.status,
    amountCents: row.amount_cents,
    invoiceRef: row.invoice_ref,
    createdAt: row.created_at,
    activatedAt: row.activated_at,
    currentPeriodEnd: row.current_period_end,
    canceledAt: row.canceled_at,
  };
}

const USER_COLUMNS =
  'id, email, password_hash, company, contact_name, mc_number, role, created_at, last_login_at';
const SUBSCRIPTION_COLUMNS =
  'id, user_id, plan, cadence, status, amount_cents, invoice_ref, created_at, activated_at, current_period_end, canceled_at';

export function pgStore(url: string): Store {
  const pool = poolFor(url);

  async function query<T>(sql: string, params: unknown[]): Promise<T[]> {
    let client: PoolClient | undefined;
    try {
      client = await pool.connect();
      const result = await client.query(sql, params);
      return result.rows as T[];
    } finally {
      client?.release();
    }
  }

  return {
    kind: 'postgres',

    async createUser(input) {
      const rows = await query<UserRow>(
        `insert into mg_users (email, password_hash, company, contact_name, mc_number)
         values ($1, $2, $3, $4, $5)
         on conflict (email) do nothing
         returning ${USER_COLUMNS}`,
        [input.email, input.passwordHash, input.company, input.contactName, input.mcNumber],
      );
      const row = rows[0];
      return row ? toUser(row) : null;
    },

    async findUserByEmail(email) {
      const rows = await query<UserRow>(`select ${USER_COLUMNS} from mg_users where email = $1 limit 1`, [email]);
      const row = rows[0];
      return row ? toUser(row) : null;
    },

    async findUserBySession(tokenHash) {
      const rows = await query<UserRow>(
        `select u.id, u.email, u.password_hash, u.company, u.contact_name, u.mc_number, u.role, u.created_at, u.last_login_at
           from mg_sessions s
           join mg_users u on u.id = s.user_id
          where s.token_hash = $1 and s.expires_at > now()
          limit 1`,
        [tokenHash],
      );
      const row = rows[0];
      return row ? withoutSecret(toUser(row)) : null;
    },

    async recordLogin(userId) {
      await query('update mg_users set last_login_at = now() where id = $1', [userId]);
    },

    async createSession(input) {
      await query(
        `insert into mg_sessions (user_id, token_hash, expires_at, ip, user_agent)
         values ($1, $2, $3, $4, $5)`,
        [input.userId, input.tokenHash, input.expiresAt, input.ip ?? null, input.userAgent ?? null],
      );
      await query('delete from mg_sessions where expires_at <= now()', []);
    },

    async deleteSession(tokenHash) {
      await query('delete from mg_sessions where token_hash = $1', [tokenHash]);
    },

    async listSubscriptions(userId) {
      const rows = await query<SubscriptionRow>(
        `select ${SUBSCRIPTION_COLUMNS} from mg_subscriptions where user_id = $1 order by created_at desc`,
        [userId],
      );
      return rows.map(toSubscription);
    },

    async openInvoice(input) {
      const rows = await query<SubscriptionRow>(
        `insert into mg_subscriptions (user_id, plan, cadence, status, amount_cents, invoice_ref)
         values ($1, $2, $3, 'pending_payment', $4, $5)
         on conflict (user_id) where status = 'pending_payment'
         do update set plan = excluded.plan, cadence = excluded.cadence,
                       amount_cents = excluded.amount_cents, invoice_ref = excluded.invoice_ref
         returning ${SUBSCRIPTION_COLUMNS}`,
        [input.userId, input.plan, input.cadence, input.amountCents, input.invoiceRef],
      );
      const row = rows[0];
      if (!row) throw new Error('openInvoice returned no row');
      return toSubscription(row);
    },

    async activateSubscription(id, periodEnd) {
      const rows = await query<SubscriptionRow>(
        `update mg_subscriptions
            set status = 'active',
                activated_at = coalesce(activated_at, now()),
                current_period_end = $2
          where id = $1 and status in ('pending_payment', 'active', 'past_due')
          returning ${SUBSCRIPTION_COLUMNS}`,
        [id, periodEnd],
      );
      const row = rows[0];
      return row ? toSubscription(row) : null;
    },

    async cancelSubscription(userId, id) {
      await query(
        `update mg_subscriptions set status = 'canceled', canceled_at = now()
          where id = $1 and user_id = $2 and status <> 'canceled'`,
        [id, userId],
      );
    },

    async listPending() {
      type PendingRow = SubscriptionRow & {
        email: string;
        company: string | null;
        contact_name: string | null;
        mc_number: string | null;
        user_role: Role;
        user_created_at: Date;
        last_login_at: Date | null;
      };
      const rows = await query<PendingRow>(
        `select s.id, s.user_id, s.plan, s.cadence, s.status, s.amount_cents, s.invoice_ref, s.created_at,
                s.activated_at, s.current_period_end, s.canceled_at,
                u.email, u.company, u.contact_name, u.mc_number, u.role as user_role,
                u.created_at as user_created_at, u.last_login_at
           from mg_subscriptions s
           join mg_users u on u.id = s.user_id
          where s.status = 'pending_payment'
          order by s.created_at asc
          limit 100`,
        [],
      );
      return rows.map((row) => ({
        subscription: toSubscription(row),
        user: {
          id: row.user_id,
          email: row.email,
          company: row.company,
          contactName: row.contact_name,
          mcNumber: row.mc_number,
          role: row.user_role as Role,
          createdAt: row.user_created_at,
          lastLoginAt: row.last_login_at,
        },
      }));
    },
  };
}

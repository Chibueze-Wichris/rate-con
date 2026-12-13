export type Role = 'member' | 'admin';
export type PlanId = 'core' | 'growth' | 'desk';
export type SubscriptionStatus = 'pending_payment' | 'active' | 'past_due' | 'canceled';
export type Cadence = 'monthly' | 'annual';

export type User = {
  id: string;
  email: string;
  company: string | null;
  contactName: string | null;
  mcNumber: string | null;
  role: Role;
  createdAt: Date;
  lastLoginAt: Date | null;
};

export type StoredUser = User & { passwordHash: string };

export type Subscription = {
  id: string;
  userId: string;
  plan: PlanId;
  cadence: Cadence;
  status: SubscriptionStatus;
  amountCents: number;
  invoiceRef: string | null;
  createdAt: Date;
  activatedAt: Date | null;
  currentPeriodEnd: Date | null;
  canceledAt: Date | null;
};

export type NewUser = {
  email: string;
  passwordHash: string;
  company: string | null;
  contactName: string | null;
  mcNumber: string | null;
};

export type NewSession = {
  userId: string;
  tokenHash: string;
  expiresAt: Date;
  ip?: string | null;
  userAgent?: string | null;
};

/**
 * The whole persistence surface the app needs. Postgres implements it with
 * SQL (db/schema.sql); memory implements it for tests and for a checkout with
 * no DATABASE_URL, where accounts deliberately do not survive a restart.
 */
export interface Store {
  readonly kind: 'postgres' | 'memory';
  createUser(input: NewUser): Promise<StoredUser | null>;
  findUserByEmail(email: string): Promise<StoredUser | null>;
  findUserBySession(tokenHash: string): Promise<User | null>;
  recordLogin(userId: string): Promise<void>;
  createSession(input: NewSession): Promise<void>;
  deleteSession(tokenHash: string): Promise<void>;
  listSubscriptions(userId: string): Promise<Subscription[]>;
  /** Creates the invoice, or rewrites the one still unpaid. */
  openInvoice(input: {
    userId: string;
    plan: PlanId;
    cadence: Cadence;
    amountCents: number;
    invoiceRef: string;
  }): Promise<Subscription>;
  activateSubscription(id: string, periodEnd: Date): Promise<Subscription | null>;
  cancelSubscription(userId: string, id: string): Promise<void>;
  listPending(): Promise<Array<{ subscription: Subscription; user: User }>>;
}

export function databaseUrl(): string | null {
  const url = process.env.DATABASE_URL?.trim();
  return url && url.length > 0 ? url : null;
}

export function authConfigured(): boolean {
  return databaseUrl() !== null;
}

let cached: Promise<Store> | null = null;

export async function getStore(): Promise<Store> {
  const url = databaseUrl();
  if (!url) {
    const { memoryStore } = await import('./memory-store');
    return memoryStore();
  }
  cached ??= import('./pg-store').then((module) => module.pgStore(url));
  return cached;
}

/** Test hook: forget the resolved store so a new DATABASE_URL is honoured. */
export function resetStore(): void {
  cached = null;
}

import { randomUUID } from 'node:crypto';

import type { NewSession, NewUser, Store, StoredUser, Subscription, User } from './store';

type MemoryState = {
  users: Map<string, StoredUser>;
  byEmail: Map<string, string>;
  sessions: Map<string, { userId: string; expiresAt: Date }>;
  subscriptions: Subscription[];
};

const globalStore = globalThis as unknown as { __mgMemory?: MemoryState };

function state(): MemoryState {
  globalStore.__mgMemory ??= {
    users: new Map(),
    byEmail: new Map(),
    sessions: new Map(),
    subscriptions: [],
  };
  return globalStore.__mgMemory;
}

function publicUser(user: StoredUser): User {
  const { passwordHash: _ignored, ...rest } = user;
  return rest;
}

/** Deterministic stand-in used by the test suite and by keyless checkouts. */
export function memoryStore(): Store {
  const db = state();

  return {
    kind: 'memory',

    async createUser(input: NewUser) {
      if (db.byEmail.has(input.email)) return null;
      const now = new Date();
      const user: StoredUser = {
        id: randomUUID(),
        email: input.email,
        passwordHash: input.passwordHash,
        company: input.company,
        contactName: input.contactName,
        mcNumber: input.mcNumber,
        role: 'member',
        createdAt: now,
        lastLoginAt: null,
      };
      db.users.set(user.id, user);
      db.byEmail.set(user.email, user.id);
      return user;
    },

    async findUserByEmail(email: string) {
      const id = db.byEmail.get(email);
      return id ? (db.users.get(id) ?? null) : null;
    },

    async findUserBySession(tokenHash: string) {
      const session = db.sessions.get(tokenHash);
      if (!session) return null;
      if (session.expiresAt.getTime() <= Date.now()) {
        db.sessions.delete(tokenHash);
        return null;
      }
      const user = db.users.get(session.userId);
      return user ? publicUser(user) : null;
    },

    async recordLogin(userId: string) {
      const user = db.users.get(userId);
      if (user) user.lastLoginAt = new Date();
    },

    async createSession(input: NewSession) {
      db.sessions.set(input.tokenHash, { userId: input.userId, expiresAt: input.expiresAt });
    },

    async deleteSession(tokenHash: string) {
      db.sessions.delete(tokenHash);
    },

    async listSubscriptions(userId: string) {
      return db.subscriptions
        .filter((entry) => entry.userId === userId)
        .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
    },

    async openInvoice(input) {
      const existing = db.subscriptions.find(
        (entry) => entry.userId === input.userId && entry.status === 'pending_payment',
      );
      if (existing) {
        existing.plan = input.plan;
        existing.cadence = input.cadence;
        existing.amountCents = input.amountCents;
        existing.invoiceRef = input.invoiceRef;
        return existing;
      }
      const subscription: Subscription = {
        id: randomUUID(),
        userId: input.userId,
        plan: input.plan,
        cadence: input.cadence,
        status: 'pending_payment',
        amountCents: input.amountCents,
        invoiceRef: input.invoiceRef,
        createdAt: new Date(),
        activatedAt: null,
        currentPeriodEnd: null,
        canceledAt: null,
      };
      db.subscriptions.push(subscription);
      return subscription;
    },

    async activateSubscription(id: string, periodEnd: Date) {
      const subscription = db.subscriptions.find((entry) => entry.id === id);
      if (!subscription) return null;
      subscription.status = 'active';
      subscription.activatedAt ??= new Date();
      subscription.currentPeriodEnd = periodEnd;
      return subscription;
    },

    async cancelSubscription(userId: string, id: string) {
      const subscription = db.subscriptions.find((entry) => entry.id === id && entry.userId === userId);
      if (!subscription) return;
      subscription.status = 'canceled';
      subscription.canceledAt = new Date();
    },

    async listPending() {
      return db.subscriptions
        .filter((entry) => entry.status === 'pending_payment')
        .sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime())
        .flatMap((subscription) => {
          const user = db.users.get(subscription.userId);
          return user ? [{ subscription, user: publicUser(user) }] : [];
        });
    },
  };
}

import { randomBytes } from 'node:crypto';

import { one, sql } from '@/lib/db';

/**
 * A per-account inbound address: a broker forwards one rule, we get a
 * mailbox that only they hold.
 */
export async function ensureInboundSlug(userId: string, email: string): Promise<string> {
  const existing = await one<{ inbound_slug: string | null }>('select inbound_slug from mg_users where id = $1', [userId]);
  if (existing?.inbound_slug) return existing.inbound_slug;

  const local = email.split('@')[0]?.replace(/[^a-z0-9]/gi, '').toLowerCase().slice(0, 10) || 'broker';
  const slug = `${local}-${randomBytes(3).toString('hex')}`;

  await sql('update mg_users set inbound_slug = coalesce(inbound_slug, $2) where id = $1', [userId, slug]);
  const row = await one<{ inbound_slug: string | null }>('select inbound_slug from mg_users where id = $1', [userId]);
  return row?.inbound_slug ?? slug;
}

export async function userForInboundAddress(address: string): Promise<{ id: string; email: string } | null> {
  const slug = address.split('@')[0]?.trim().toLowerCase();
  if (!slug) return null;
  return one<{ id: string; email: string }>('select id, email from mg_users where inbound_slug = $1', [slug]);
}

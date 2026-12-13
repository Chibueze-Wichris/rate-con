import { Pool } from 'pg';

const globalPool = globalThis as unknown as { __mgPool?: { url: string; pool: Pool } };

export class DatabaseNotConfigured extends Error {
  constructor() {
    super('DATABASE_URL is not set');
    this.name = 'DatabaseNotConfigured';
  }
}

export function databaseUrl(): string | null {
  const url = process.env.DATABASE_URL?.trim();
  return url && url.length > 0 ? url : null;
}

/**
 * Managed Postgres wants TLS; a local socket or loopback does not. Supabase and
 * Neon both sit behind a proxy certificate we do not pin, so verification is
 * relaxed exactly there and nowhere else.
 */
export function sslFor(url: string): { rejectUnauthorized: boolean } | undefined {
  if (/[?&]host=\//.test(url)) return undefined;
  return /(^|\/\/)(localhost|127\.0\.0\.1|\[::1\])/.test(url) ? undefined : { rejectUnauthorized: false };
}

export async function sql<T = Record<string, unknown>>(query: string, params: unknown[] = []): Promise<T[]> {
  const url = databaseUrl();
  if (!url) throw new DatabaseNotConfigured();

  if (globalPool.__mgPool?.url !== url) {
    globalPool.__mgPool = {
      url,
      pool: new Pool({
        connectionString: url,
        max: 3,
        idleTimeoutMillis: 10_000,
        connectionTimeoutMillis: 8_000,
        ssl: sslFor(url),
        application_name: 'marginguard',
      }),
    };
  }

  const client = await globalPool.__mgPool.pool.connect();
  try {
    const result = await client.query(query, params);
    return result.rows as T[];
  } finally {
    client.release();
  }
}

export async function one<T = Record<string, unknown>>(query: string, params: unknown[] = []): Promise<T | null> {
  const rows = await sql<T>(query, params);
  return rows[0] ?? null;
}

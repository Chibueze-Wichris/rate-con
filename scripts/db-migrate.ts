import { readFile } from 'node:fs/promises';
import { join } from 'node:path';

import { Pool } from 'pg';

/**
 * Applies db/schema.sql. Idempotent: every statement is `if not exists`.
 * Run with `DATABASE_URL=postgres://… npm run db:migrate`.
 */
async function main() {
  const url = process.env.DATABASE_URL?.trim();
  if (!url) {
    console.error('DATABASE_URL is not set. Nothing to migrate.');
    process.exit(1);
  }

  const schema = await readFile(join(process.cwd(), 'db', 'schema.sql'), 'utf8');
  const local = /[?&]host=\//.test(url) || /(^|\/\/)(localhost|127\.0\.0\.1|\[::1\])/.test(url);
  const pool = new Pool({ connectionString: url, ssl: local ? undefined : { rejectUnauthorized: false } });

  try {
    await pool.query(schema);
    const tables = await pool.query<{ table_name: string }>(
      `select table_name from information_schema.tables
        where table_schema = 'public' and table_name like 'mg_%' order by table_name`,
    );
    console.log('Applied db/schema.sql. Tables:', tables.rows.map((row) => row.table_name).join(', '));
  } finally {
    await pool.end();
  }
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});

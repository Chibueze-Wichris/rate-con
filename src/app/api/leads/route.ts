import { NextResponse } from 'next/server';
import { appendFile, mkdir } from 'node:fs/promises';
import { dirname, join } from 'node:path';

export const runtime = 'nodejs';

type LeadPayload = {
  email?: unknown;
  company?: unknown;
  loadsPerMonth?: unknown;
};

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export async function POST(request: Request) {
  let payload: LeadPayload;
  try {
    payload = (await request.json()) as LeadPayload;
  } catch {
    return NextResponse.json({ ok: false, error: 'Malformed request.' }, { status: 400 });
  }

  const email = typeof payload.email === 'string' ? payload.email.trim().toLowerCase() : '';
  const company = typeof payload.company === 'string' ? payload.company.trim().slice(0, 160) : '';
  const loadsPerMonth =
    typeof payload.loadsPerMonth === 'string' && /^[a-z0-9-]{1,24}$/.test(payload.loadsPerMonth)
      ? payload.loadsPerMonth
      : null;

  if (!EMAIL.test(email) || email.length > 254) {
    return NextResponse.json({ ok: false, error: 'That email address does not look right.' }, { status: 422 });
  }

  const lead = {
    email,
    company: company || null,
    loads_per_month: loadsPerMonth,
    source: 'free-audit',
    user_agent: request.headers.get('user-agent')?.slice(0, 400) ?? null,
  };

  let stored = 'memory';

  // Postgres when credentials exist, so the lead survives the deployment.
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (url && key) {
    try {
      const response = await fetch(`${url}/rest/v1/marginguard_leads`, {
        method: 'POST',
        headers: {
          apikey: key,
          Authorization: `Bearer ${key}`,
          'Content-Type': 'application/json',
          Prefer: 'return=minimal',
        },
        body: JSON.stringify([lead]),
      });
      stored = response.ok ? 'supabase' : `supabase-error-${response.status}`;
    } catch {
      stored = 'supabase-unreachable';
    }
  }

  // Local fallback so a dev run leaves a trail.
  if (stored !== 'supabase') {
    try {
      const path = join(process.cwd(), '.data', 'leads.jsonl');
      await mkdir(dirname(path), { recursive: true });
      await appendFile(path, `${JSON.stringify({ ...lead, at: new Date().toISOString(), stored })}\n`, 'utf8');
      stored = stored === 'memory' ? 'file' : stored;
    } catch {
      // Read-only filesystem in production: the log line below is the record.
    }
    console.log(`[leads] captured ${email} (${stored})`);
  }

  const response = NextResponse.json({ ok: true, stored });
  response.cookies.set('mg_pass', '1', {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: 60 * 60 * 24 * 30,
  });
  return response;
}

import { cookies } from 'next/headers';

import { auditCorpus, findLoad } from '@/lib/corpus';
import { draftDispute } from '@/lib/dispute';

export async function GET(request: Request) {
  const cookieStore = await cookies();
  if (cookieStore.get('mg_pass')?.value !== '1') {
    return new Response('Unlock the audit first.', { status: 401 });
  }

  const audits = auditCorpus();
  const blocks: string[] = [
    'MARGINGUARD — SAMPLE AUDIT DISPUTE DRAFTS',
    'Northbridge Freight Solutions LLC · 10 loads',
    '',
    'DRAFTS ONLY. Nothing here has been sent. Review each letter before it leaves your desk.',
    '='.repeat(78),
    '',
  ];

  for (const audit of audits) {
    const load = findLoad(audit.loadNumber);
    if (!load) continue;
    if (audit.totals.atRiskCents === 0) continue;
    const draft = draftDispute(audit, { broker: load.rateCon.broker });
    blocks.push(
      `LOAD ${audit.loadNumber} · ${audit.carrierName} · invoice ${audit.invoiceNumber}`,
      `Subject: ${draft.subject}`,
      '-'.repeat(78),
      draft.body,
      '',
      '='.repeat(78),
      '',
    );
  }

  return new Response(blocks.join('\n'), {
    headers: {
      'Content-Type': 'text/plain; charset=utf-8',
      'Content-Disposition': 'attachment; filename="marginguard-dispute-drafts.txt"',
      'Cache-Control': 'no-store',
    },
  });
}

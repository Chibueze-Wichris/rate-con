import Link from 'next/link';

import { Footer, Nav } from '@/components/chrome';
import { ensureInboundSlug } from '@/lib/auth/inbound';
import { requireAccess } from '@/lib/auth/guards';
import { listIntakes } from '@/lib/cards';
import { databaseUrl } from '@/lib/db';
import { inboundAddress, integrationById } from '@/lib/integrations';

export const metadata = { title: 'Inbox · MarginGuard' };

const STATUS_TONE: Record<string, string> = {
  received: 'chip-plain',
  extracted: 'chip-review',
  matched: 'chip-clean',
  rejected: 'chip-recoverable',
  failed: 'chip-recoverable',
};

export default async function InboxPage() {
  const viewer = await requireAccess('/inbox');
  const intakes = await listIntakes(viewer.user.id);

  let address: string | null = null;
  if (databaseUrl()) {
    try {
      address = inboundAddress(await ensureInboundSlug(viewer.user.id, viewer.user.email));
    } catch {
      address = null;
    }
  }

  const resend = integrationById('resend');

  return (
    <>
      <Nav active="/inbox" />
      <main>
        <section className="page-head">
          <div className="shell">
            <div className="breadcrumb">
              <Link href="/queue">Queue</Link> <span>/</span> <span>Inbox</span>
            </div>
            <h1>Inbox</h1>
            <p className="muted" style={{ marginTop: 8, maxWidth: '68ch' }}>
              Every email that reached your forwarding address, what the extractor read, and whether it became a card.
            </p>

            <div className="address-row">
              <div>
                <div className="block-label">Forward carrier invoices to</div>
                <div className="address">{address ?? '— no DATABASE_URL —'}</div>
              </div>
              <div className={`chip ${resend?.configured ? 'chip-clean' : 'chip-recoverable'}`}>
                {resend?.configured ? 'inbound webhook configured' : 'inbound webhook not configured'}
              </div>
            </div>
          </div>
        </section>

        <section className="section" style={{ borderBottom: 0 }}>
          <div className="shell">
            {intakes.length === 0 ? (
              <div className="notice notice-info">
                <strong>Nothing has arrived yet.</strong>
                <div>
                  {resend?.configured
                    ? 'Forward one invoice with its rate confirmation and POD. It appears here, then in the queue.'
                    : 'Inbound email is not configured, so nothing can arrive. Set RESEND_API_KEY and RESEND_WEBHOOK_SECRET, then point the domain MX at Resend. See '}
                  {!resend?.configured && <Link href="/setup">setup</Link>}
                </div>
              </div>
            ) : (
              <div className="table-wrap">
                <table className="table">
                  <thead>
                    <tr>
                      <th>Received</th>
                      <th>From</th>
                      <th>Subject</th>
                      <th className="num">Files</th>
                      <th>Status</th>
                      <th>Detail</th>
                    </tr>
                  </thead>
                  <tbody>
                    {intakes.map((intake, index) => (
                      <tr key={`${intake.received_at.toISOString()}-${index}`}>
                        <td className="mono small">{intake.received_at.toISOString().replace('T', ' ').slice(0, 16)}</td>
                        <td className="small">{intake.from_address ?? '—'}</td>
                        <td className="small">{intake.subject ?? '—'}</td>
                        <td className="num">{intake.attachment_count}</td>
                        <td>
                          <span className={`chip ${STATUS_TONE[intake.status] ?? 'chip-plain'}`}>{intake.status}</span>
                        </td>
                        <td className="small muted">{intake.detail ?? '—'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </section>
      </main>
      <Footer />
    </>
  );
}

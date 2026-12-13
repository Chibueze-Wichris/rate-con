import Link from 'next/link';

import { Footer, Nav } from '@/components/chrome';
import { ensureInboundSlug } from '@/lib/auth/inbound';
import { requireViewer } from '@/lib/auth/guards';
import { databaseUrl } from '@/lib/db';
import { inboundAddress, integrations, missingIntegrations, pipelineReady } from '@/lib/integrations';

export const metadata = { title: 'Setup · MarginGuard' };

export default async function SetupPage() {
  const viewer = await requireViewer('/setup');
  const entries = integrations();
  const missing = missingIntegrations();
  const ready = pipelineReady();

  let address: string | null = null;
  if (databaseUrl()) {
    try {
      address = inboundAddress(await ensureInboundSlug(viewer.user.id, viewer.user.email));
    } catch {
      address = null;
    }
  }

  return (
    <>
      <Nav active="/setup" />
      <main>
        <section className="page-head">
          <div className="shell">
            <div className="breadcrumb">
              <Link href="/">MarginGuard</Link> <span>/</span> <span>Setup</span>
            </div>
            <h1>Setup</h1>
            <p className="muted" style={{ marginTop: 8, maxWidth: '70ch' }}>
              Five services, all on free tiers, no SDKs beyond the database driver. This page reads the environment
              live: a key is either present or it is not, and the pipeline refuses the work when one is missing.
            </p>

            <div className={`notice ${ready ? 'notice-ok' : 'notice-error'}`} style={{ marginTop: 20 }}>
              <strong>{ready ? 'Pipeline is live.' : 'Pipeline is blocked.'}</strong>
              <div>
                {ready
                  ? 'Forward an invoice and the card lands in chat. Nothing else is required.'
                  : `Still missing: ${missing.map((entry) => entry.name).join(', ')}.`}
              </div>
            </div>

            {address && (
              <div className="address-row">
                <div>
                  <div className="block-label">Your forwarding address</div>
                  <div className="address">{address}</div>
                </div>
                <div className="small muted" style={{ maxWidth: '34ch' }}>
                  One rule in the billing inbox. Files stay attached; the load number is what matches the three
                  documents together.
                </div>
              </div>
            )}
          </div>
        </section>

        <section className="section" style={{ borderBottom: 0 }}>
          <div className="shell">
            <div className="setup-grid">
              {entries.map((entry) => (
                <div className={`integration${entry.configured ? ' ok' : ' missing'}`} key={entry.id}>
                  <div className="integration-head">
                    <span className="integration-name">{entry.name}</span>
                    <span className={`chip ${entry.configured ? 'chip-clean' : 'chip-recoverable'}`}>
                      {entry.configured ? 'configured' : entry.optional ? 'optional' : 'missing'}
                    </span>
                  </div>
                  <p className="small" style={{ marginTop: 8 }}>{entry.gate}</p>
                  <div className="env-list">
                    {entry.env.map((name) => (
                      <code key={name}>{name}</code>
                    ))}
                  </div>
                  <p className="small muted" style={{ marginTop: 8 }}>{entry.what}</p>
                  <p className="small" style={{ color: entry.configured ? 'var(--muted)' : 'var(--risk)' }}>
                    Without it: {entry.without}
                  </p>
                  <a className="open" href={entry.docs} target="_blank" rel="noreferrer">
                    Get the key ↗
                  </a>
                </div>
              ))}
            </div>

            <div className="note-box" style={{ marginTop: 28 }}>
              <strong>Why the app will not pretend.</strong>
              There is no simulated Slack delivery, no fake extraction and no fallback queue in this build. If a key is
              absent the pipeline stops and says which one, because a demo that fakes the last mile is how a billing
              product ends up sending a wrong number to a carrier.
            </div>

            <div style={{ display: 'flex', gap: 10, marginTop: 22 }}>
              <Link href="/queue" className="btn btn-primary btn-sm">Open the queue</Link>
              <Link href="/account" className="btn btn-ghost btn-sm">Account and invoice</Link>
            </div>
          </div>
        </section>
      </main>
      <Footer />
    </>
  );
}

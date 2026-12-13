import Link from 'next/link';

import { getViewer } from '@/lib/auth/guards';
import type { LoadVerdict } from '@/lib/domain';

export async function Nav({ active }: { active?: string }) {
  const viewer = await getViewer();

  const link = (href: string, text: string) => (
    <Link href={href} style={active === href ? { color: 'var(--ink)', fontWeight: 600 } : undefined}>
      {text}
    </Link>
  );

  return (
    <header className="nav">
      <div className="nav-inner">
        <Link href="/" className="wordmark">
          <span className="mark" aria-hidden="true">
            MG
          </span>
          MarginGuard
        </Link>
        <nav className="nav-links" aria-label="Primary">
          {viewer ? (
            <>
              {link('/queue', 'Queue')}
              {link('/watch', 'Watch notes')}
              {link('/inbox', 'Inbox')}
              {link('/setup', 'Setup')}
              {link('/account', 'Account')}
            </>
          ) : (
            <>
              {link('/pricing', 'Pricing')}
              {link('/method', 'The rules')}
              <Link href="/login" className="btn btn-ghost btn-sm">
                Sign in
              </Link>
              <Link href="/signup" className="btn btn-accent btn-sm">
                Start at $299/mo
              </Link>
            </>
          )}
          {viewer && (
            <Link href="/account" className="btn btn-ghost btn-sm">
              {viewer.user.email.split('@')[0]}
            </Link>
          )}
        </nav>
      </div>
    </header>
  );
}

export function Footer() {
  return (
    <footer className="footer">
      <div className="shell">
        <div className="footer-grid">
          <div>
            <strong style={{ color: 'var(--ink)' }}>MarginGuard</strong>
            <div className="small" style={{ marginTop: 4 }}>
              The inbox watcher for carrier invoices.
            </div>
          </div>
          <div className="small" style={{ display: 'flex', gap: 22, flexWrap: 'wrap' }}>
            <Link href="/pricing">Pricing</Link>
            <Link href="/method">The rules</Link>
            <Link href="/setup">Setup</Link>
            <Link href="/login">Sign in</Link>
          </div>
        </div>
        <p className="fine">
          Every figure is computed deterministically from the rate confirmation, the invoice and the POD. Drafts
          are never sent automatically — a person sends them. The brokerage, carriers and sample documents in this
          app are fictional; the arithmetic, clause language and letters are real.
        </p>
      </div>
    </footer>
  );
}

const VERDICT_LABEL: Record<LoadVerdict, string> = {
  clean: 'Clean',
  recoverable: 'Recoverable',
  review: 'Needs evidence',
};

export function VerdictChip({ verdict }: { verdict: LoadVerdict }) {
  return <span className={`chip chip-${verdict}`}>{VERDICT_LABEL[verdict]}</span>;
}

export function StatusChip({ status }: { status: 'approve' | 'shortPay' | 'dispute' | 'needsEvidence' }) {
  const map = {
    approve: { className: 'chip-clean', label: 'Approved' },
    shortPay: { className: 'chip-recoverable', label: 'Short-pay' },
    dispute: { className: 'chip-recoverable', label: 'Dispute' },
    needsEvidence: { className: 'chip-review', label: 'Hold' },
  } as const;
  const entry = map[status];
  return <span className={`chip ${entry.className}`}>{entry.label}</span>;
}

export function Notice({
  tone = 'info',
  title,
  children,
}: {
  tone?: 'info' | 'error' | 'ok' | 'warn';
  title: string;
  children?: React.ReactNode;
}) {
  return (
    <div className={`notice notice-${tone}`}>
      <strong>{title}</strong>
      {children ? <div style={{ marginTop: 4 }}>{children}</div> : null}
    </div>
  );
}

import Link from 'next/link';

import type { LoadVerdict } from '@/lib/domain';

export function Nav() {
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
          <Link href="/audit">Sample audit</Link>
          <Link href="/method">The rules</Link>
          <Link href="/#pricing">Pricing</Link>
          <Link href="/audit" className="btn btn-primary btn-sm">
            Run the free audit
          </Link>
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
              Three-way match for carrier invoices.
            </div>
          </div>
          <div className="small" style={{ display: 'flex', gap: 22, flexWrap: 'wrap' }}>
            <Link href="/audit">Sample audit</Link>
            <Link href="/method">The rules</Link>
            <Link href="/#pricing">Pricing</Link>
            <Link href="/#faq">Questions</Link>
          </div>
        </div>
        <p className="fine">
          Built as a lead magnet for a freight billing product. The brokerage, carriers, facilities and documents
          in the sample audit are fictional; the arithmetic, the clause language and the dispute letters are real.
          Nothing in this app is sent to a carrier automatically, and no document is processed by a language model.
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

import Link from 'next/link';
import { redirect } from 'next/navigation';

import { SignInForm } from '@/components/auth-forms';
import { Footer } from '@/components/chrome';
import { getViewer, safeNext } from '@/lib/auth/guards';

export const metadata = { title: 'Sign in · MarginGuard' };

export default async function LoginPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const params = await searchParams;
  const next = safeNext(params.next, '/queue');
  const viewer = await getViewer();
  if (viewer) redirect(viewer.access ? next : '/pricing');

  return (
    <>
      <main>
        <section className="page-head">
          <div className="shell-narrow">
            <div className="breadcrumb">
              <Link href="/">MarginGuard</Link> <span>/</span> <span>Sign in</span>
            </div>
            <h1>Sign in</h1>
            <p className="muted" style={{ marginTop: 10 }}>
              Accounts are paid accounts. If you have an invoice outstanding, sign in to see its reference.
            </p>
            <div className="auth-card">
              <SignInForm next={next} />
            </div>
            <p className="small muted" style={{ marginTop: 16 }}>
              No account yet? <Link href="/signup" style={{ color: 'var(--accent)' }}>Start Core at $299/month</Link>.
            </p>
          </div>
        </section>
      </main>
      <Footer />
    </>
  );
}

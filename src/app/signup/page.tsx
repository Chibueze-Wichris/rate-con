import Link from 'next/link';
import { redirect } from 'next/navigation';

import { SignUpForm } from '@/components/auth-forms';
import { Footer } from '@/components/chrome';
import { getViewer, safeNext } from '@/lib/auth/guards';
import { GUARANTEE } from '@/lib/billing/plans';

export const metadata = { title: 'Create an account · MarginGuard' };

export default async function SignupPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const params = await searchParams;
  const next = safeNext(params.next, '/pricing');
  const plan = typeof params.plan === 'string' ? params.plan : undefined;
  const viewer = await getViewer();
  if (viewer) redirect(viewer.access ? '/queue' : next);

  return (
    <>
      <main>
        <section className="page-head">
          <div className="shell-narrow">
            <div className="breadcrumb">
              <Link href="/">MarginGuard</Link> <span>/</span> <span>Create account</span>
            </div>
            <h1>One forwarding rule, then the cards start arriving.</h1>
            <p className="muted" style={{ marginTop: 10, maxWidth: '58ch' }}>
              There is no free tier and no trial. You get an invoice reference now, the pipeline opens the moment it
              clears, and the first month is covered by the {GUARANTEE.headline.toLowerCase()}.
            </p>
            <div className="auth-card">
              <SignUpForm next={next} plan={plan} />
            </div>
            <p className="small muted" style={{ marginTop: 16 }}>
              Already have an account? <Link href="/login" style={{ color: 'var(--accent)' }}>Sign in</Link>.
            </p>
          </div>
        </section>
      </main>
      <Footer />
    </>
  );
}

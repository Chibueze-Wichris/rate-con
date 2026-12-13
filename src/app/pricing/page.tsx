import Link from 'next/link';

import { PlanButton } from '@/components/auth-forms';
import { Footer, Nav } from '@/components/chrome';
import { getViewer, safeNext } from '@/lib/auth/guards';
import { ANNUAL_UNLOCKS, GUARANTEE, PLANS, cadenceLabel, dollars } from '@/lib/billing/plans';

export const metadata = { title: 'Pricing · MarginGuard' };

export default async function PricingPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const params = await searchParams;
  const cadence = params.cadence === 'annual' ? 'annual' : 'monthly';
  const locked = typeof params.locked === 'string' ? safeNext(params.locked, '/queue') : null;
  const viewer = await getViewer();

  return (
    <>
      <Nav active="/pricing" />
      <main>
        <section className="page-head">
          <div className="shell">
            <div className="breadcrumb">
              <Link href="/">MarginGuard</Link> <span>/</span> <span>Pricing</span>
            </div>
            <h1>Paid from day one.</h1>
            <p className="muted" style={{ marginTop: 10, maxWidth: '62ch' }}>
              One or two invalid accessorials a month covers Core. There is no free audit, no trial and no card form
              pretending to be a demo — you buy the desk, or you keep checking three PDFs by hand.
            </p>

            {locked && (
              <div className="notice notice-warn" style={{ marginTop: 18 }}>
                <strong>{locked} is behind the paywall.</strong>
                <div>
                  Choose a plan below. Access opens as soon as the invoice clears, and the first 30 days are covered
                  by the guarantee.
                </div>
              </div>
            )}

            <div className="cadence-toggle">
              <Link href="/pricing?cadence=monthly" className={cadence === 'monthly' ? 'on' : ''}>
                Monthly
              </Link>
              <Link href="/pricing?cadence=annual" className={cadence === 'annual' ? 'on' : ''}>
                Annual · 10 months
              </Link>
            </div>

            <div className="pricing pricing-3">
              {PLANS.map((plan) => {
                const amount = cadence === 'annual' ? plan.annualCents : plan.monthlyCents;
                return (
                  <div className={`tier${plan.featured ? ' featured' : ''}`} key={plan.id}>
                    <div className="name">{plan.name}</div>
                    <div className="price">{dollars(amount)}</div>
                    <div className="per">{cadenceLabel(cadence)}</div>
                    <div className="small muted" style={{ marginTop: 10 }}>{plan.scope}</div>
                    <p className="tier-promise">{plan.promise}</p>
                    <ul>
                      {plan.features.map((feature) => (
                        <li key={feature}>{feature}</li>
                      ))}
                    </ul>
                    <PlanButton
                      plan={plan.id}
                      cadence={cadence}
                      label={viewer?.access ? `Switch to ${plan.name}` : `Start ${plan.name}`}
                      className={plan.featured ? 'btn btn-accent' : 'btn btn-primary'}
                    />
                  </div>
                );
              })}
            </div>

            <div className="guarantee">
              <div>
                <div className="kicker" style={{ color: 'var(--accent)' }}>The guarantee</div>
                <h2 style={{ fontFamily: 'var(--serif)', fontSize: 26, marginTop: 6 }}>{GUARANTEE.headline}</h2>
                <p style={{ marginTop: 10, maxWidth: '62ch' }}>{GUARANTEE.body}</p>
                <p className="small" style={{ marginTop: 8 }}>
                  The threshold is {dollars(GUARANTEE.thresholdMonthlyCents)} of caught charges — three times the
                  Core monthly fee — measured on the invoices you forward in the first 30 days.
                </p>
              </div>
              <div>
                <div className="block-label">Annual unlocks</div>
                <ul className="plain-list">
                  {ANNUAL_UNLOCKS.map((unlock) => (
                    <li key={unlock}>{unlock}</li>
                  ))}
                </ul>
                <p className="form-note">
                  These are the compounding parts: they get better the longer the account runs, which is exactly why
                  they belong on the annual commitment rather than behind a free trial.
                </p>
              </div>
            </div>

            <p className="small muted" style={{ marginTop: 26 }}>
              Invoices are issued monthly or annually and settled by ACH or wire. Card checkout is a configuration
              change, not a rebuild: entitlement already lives in Postgres with a period end.
            </p>
          </div>
        </section>
      </main>
      <Footer />
    </>
  );
}

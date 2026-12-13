import Link from 'next/link';

import { signOutAction } from '@/app/actions/auth';
import { cancelSubscriptionAction } from '@/app/actions/billing';
import { Footer, Nav } from '@/components/chrome';
import { ensureInboundSlug } from '@/lib/auth/inbound';
import { requireViewer } from '@/lib/auth/guards';
import { databaseUrl } from '@/lib/db';
import { currentSubscription, daysRemaining } from '@/lib/billing/entitlement';
import { inboundAddress } from '@/lib/integrations';
import { GUARANTEE, cadenceLabel, dollars, planById } from '@/lib/billing/plans';
import { formatUsd } from '@/lib/money';
import { cents } from '@/lib/money';

export const metadata = { title: 'Account · MarginGuard' };

const STATUS_COPY: Record<string, string> = {
  pending_payment: 'Invoice issued, waiting for payment',
  active: 'Active',
  past_due: 'Past due',
  canceled: 'Canceled',
};

export default async function AccountPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const params = await searchParams;
  const viewer = await requireViewer('/account');
  const subscription = currentSubscription(viewer.subscriptions);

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
      <Nav active="/account" />
      <main>
        <section className="page-head">
          <div className="shell">
            <div className="breadcrumb">
              <Link href="/queue">Queue</Link> <span>/</span> <span>Account</span>
            </div>
            <h1>{viewer.user.company || viewer.user.email}</h1>
            <p className="muted" style={{ marginTop: 8 }}>
              {viewer.user.email}
              {viewer.user.mcNumber ? ` · ${viewer.user.mcNumber}` : ''} · member since{' '}
              {viewer.user.createdAt.toISOString().slice(0, 10)}
            </p>

            {params.invoiced && (
              <div className="notice notice-warn" style={{ marginTop: 18 }}>
                <strong>Invoice raised{params.ref ? ` · ${params.ref}` : ''}.</strong>
                <div>
                  Pay by ACH or wire against that reference. The pipeline opens the moment it clears — then the
                  forwarding address below starts filling the queue.
                </div>
              </div>
            )}
            {params.canceled && (
              <div className="notice notice-info" style={{ marginTop: 18 }}>
                <strong>Subscription canceled.</strong>
                <div>Watch notes stay readable until the period ends; after that the account stops reading invoices.</div>
              </div>
            )}

            <div className="kpis" style={{ marginTop: 24 }}>
              <div className={`kpi ${viewer.access ? 'ok' : ''}`}>
                <div className="l">Access</div>
                <div className="v" style={{ fontSize: 20 }}>{viewer.access ? 'Active' : 'Not active'}</div>
                <div className="s">{subscription ? STATUS_COPY[subscription.status] : 'No plan chosen'}</div>
              </div>
              <div className="kpi">
                <div className="l">Plan</div>
                <div className="v" style={{ fontSize: 20 }}>
                  {subscription ? (planById(subscription.plan)?.name ?? subscription.plan) : '—'}
                </div>
                <div className="s">{subscription ? cadenceLabel(subscription.cadence) : 'Monthly or annual'}</div>
              </div>
              <div className="kpi">
                <div className="l">Amount</div>
                <div className="v" style={{ fontSize: 20 }}>
                  {subscription ? dollars(subscription.amountCents) : '—'}
                </div>
                <div className="s">{subscription?.invoiceRef ?? 'no invoice yet'}</div>
              </div>
              <div className="kpi">
                <div className="l">Period ends</div>
                <div className="v" style={{ fontSize: 20 }}>
                  {subscription?.currentPeriodEnd ? subscription.currentPeriodEnd.toISOString().slice(0, 10) : '—'}
                </div>
                <div className="s">
                  {subscription?.currentPeriodEnd ? `${daysRemaining(subscription)} days left` : 'starts on payment'}
                </div>
              </div>
            </div>
          </div>
        </section>

        <section className="section" style={{ paddingTop: 36, borderBottom: 0 }}>
          <div className="shell">
            <div className="two-col">
              <div>
                <div className="kicker">The forwarding rule</div>
                <h2 style={{ fontSize: 22, marginBottom: 8 }}>Your inbound address</h2>
                {address ? (
                  <>
                    <div className="address">{address}</div>
                    <p className="small muted" style={{ marginTop: 10, maxWidth: '58ch' }}>
                      In Gmail or Outlook: Settings → Forwarding → forward carrier invoices from your billing inbox to
                      this address. Keep the PDFs attached; the rate confirmation and POD can arrive in the same
                      email or in the next one, matched on the load number.
                    </p>
                  </>
                ) : (
                  <div className="notice notice-error">
                    <strong>DATABASE_URL is not set.</strong>
                    <div>Accounts and inbound addresses need Postgres. See <Link href="/setup">/setup</Link>.</div>
                  </div>
                )}

                <div className="kicker" style={{ marginTop: 30 }}>Billing</div>
                <h2 style={{ fontSize: 22, marginBottom: 8 }}>What happens on the invoice</h2>
                <ul className="plain-list">
                  <li>{GUARANTEE.headline}: {GUARANTEE.body}</li>
                  <li>Annual plans carry the 12-month back-audit, the accounting CSV export and the scorecards.</li>
                  <li>Cancel any time; the period you paid for runs to its end.</li>
                </ul>

                <div style={{ display: 'flex', gap: 10, marginTop: 22, flexWrap: 'wrap' }}>
                  <Link href="/pricing" className="btn btn-ghost btn-sm">
                    {subscription ? 'Change plan' : 'Choose a plan'}
                  </Link>
                  {subscription && subscription.status !== 'canceled' && (
                    <form action={cancelSubscriptionAction}>
                      <input type="hidden" name="subscriptionId" value={subscription.id} />
                      <button className="btn btn-ghost btn-sm" type="submit">
                        Cancel subscription
                      </button>
                    </form>
                  )}
                  <form action={signOutAction}>
                    <button className="btn btn-ghost btn-sm" type="submit">
                      Sign out
                    </button>
                  </form>
                </div>
              </div>

              <div>
                <div className="kicker">Invoices</div>
                <h2 style={{ fontSize: 22, marginBottom: 12 }}>History</h2>
                {viewer.subscriptions.length === 0 ? (
                  <p className="small muted">Nothing issued yet. Pick a plan and the first invoice appears here.</p>
                ) : (
                  <div className="table-wrap">
                    <table className="table" style={{ minWidth: 0 }}>
                      <thead>
                        <tr>
                          <th>Ref</th>
                          <th>Plan</th>
                          <th className="num">Amount</th>
                          <th>Status</th>
                        </tr>
                      </thead>
                      <tbody>
                        {viewer.subscriptions.map((entry) => (
                          <tr key={entry.id}>
                            <td className="mono" style={{ fontSize: 12 }}>{entry.invoiceRef ?? '—'}</td>
                            <td>
                              {planById(entry.plan)?.name ?? entry.plan}
                              <div className="tiny muted">{entry.cadence}</div>
                            </td>
                            <td className="num">{formatUsd(cents(entry.amountCents))}</td>
                            <td className="small">{STATUS_COPY[entry.status] ?? entry.status}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>
          </div>
        </section>
      </main>
      <Footer />
    </>
  );
}

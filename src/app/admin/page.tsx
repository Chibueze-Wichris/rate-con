import Link from 'next/link';
import { notFound } from 'next/navigation';

import { activateInvoiceAction } from '@/app/actions/billing';
import { Footer, Nav } from '@/components/chrome';
import { getViewer, isAdmin } from '@/lib/auth/guards';
import { getStore } from '@/lib/auth/store';
import { dollars, planById } from '@/lib/billing/plans';

export const metadata = { title: 'Invoices · MarginGuard' };

export default async function AdminPage() {
  const viewer = await getViewer();
  if (!isAdmin(viewer?.user)) notFound();

  const store = await getStore();
  const pending = await store.listPending();

  return (
    <>
      <Nav />
      <main>
        <section className="page-head">
          <div className="shell">
            <div className="breadcrumb">
              <Link href="/queue">Queue</Link> <span>/</span> <span>Invoices</span>
            </div>
            <h1>Open invoices</h1>
            <p className="muted" style={{ marginTop: 8 }}>
              Marking an invoice paid is the only way access turns on. It sets the period end from the cadence and is
              reversible by cancelling the subscription from the account.
            </p>
          </div>
        </section>

        <section className="section" style={{ borderBottom: 0 }}>
          <div className="shell">
            {pending.length === 0 ? (
              <div className="notice notice-info">
                <strong>Nothing outstanding.</strong>
                <div>Every issued invoice has been settled or cancelled.</div>
              </div>
            ) : (
              <div className="table-wrap">
                <table className="table">
                  <thead>
                    <tr>
                      <th>Invoice</th>
                      <th>Account</th>
                      <th>Plan</th>
                      <th className="num">Amount</th>
                      <th>Issued</th>
                      <th />
                    </tr>
                  </thead>
                  <tbody>
                    {pending.map(({ subscription, user }) => (
                      <tr key={subscription.id}>
                        <td className="mono" style={{ fontSize: 12.5 }}>{subscription.invoiceRef ?? '—'}</td>
                        <td>
                          {user.company ?? user.email}
                          <div className="tiny muted">{user.email}</div>
                        </td>
                        <td>
                          {planById(subscription.plan)?.name ?? subscription.plan}
                          <div className="tiny muted">{subscription.cadence}</div>
                        </td>
                        <td className="num">{dollars(subscription.amountCents)}</td>
                        <td className="small">{subscription.createdAt.toISOString().slice(0, 10)}</td>
                        <td style={{ textAlign: 'right' }}>
                          <form action={activateInvoiceAction}>
                            <input type="hidden" name="subscriptionId" value={subscription.id} />
                            <input type="hidden" name="cadence" value={subscription.cadence} />
                            <button className="btn btn-primary btn-sm" type="submit">
                              Mark paid → activate
                            </button>
                          </form>
                        </td>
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

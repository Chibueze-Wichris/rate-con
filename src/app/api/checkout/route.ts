import { getViewer } from '@/lib/auth/guards';
import { getStore } from '@/lib/auth/store';
import { isCadence, isPlanId, newInvoiceRef, planById, priceFor } from '@/lib/billing/plans';

export const runtime = 'nodejs';

/**
 * A relative Location, so the redirect survives whatever host the request
 * arrived on (preview URL, alias, custom domain) without rewriting it.
 */
function see(path: string): Response {
  return new Response(null, { status: 303, headers: { Location: path } });
}

/**
 * One POST per plan button. Signed out, it sends you to signup and back to
 * pricing; signed in, it raises the invoice and returns you to the account.
 */
export async function POST(request: Request) {
  const form = await request.formData();
  const planId = String(form.get('plan') ?? '');
  const cadence = String(form.get('cadence') ?? 'monthly');

  if (!isPlanId(planId) || !isCadence(cadence)) {
    return see('/pricing?error=plan');
  }

  const viewer = await getViewer();
  if (!viewer) {
    const next = `/pricing?plan=${planId}&cadence=${cadence}`;
    return see(`/signup?next=${encodeURIComponent(next)}`);
  }

  const definition = planById(planId);
  if (!definition) {
    return see('/pricing?error=plan');
  }

  const store = await getStore();
  const subscription = await store.openInvoice({
    userId: viewer.user.id,
    plan: planId,
    cadence,
    amountCents: priceFor(definition, cadence),
    invoiceRef: newInvoiceRef(),
  });

  const target = viewer.access ? '/account?upgrade=1' : '/account?invoiced=1';
  return see(`${target}&ref=${encodeURIComponent(subscription.invoiceRef ?? '')}`);
}

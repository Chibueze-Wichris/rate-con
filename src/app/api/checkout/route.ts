import { NextResponse } from 'next/server';

import { getViewer } from '@/lib/auth/guards';
import { getStore } from '@/lib/auth/store';
import { isCadence, isPlanId, newInvoiceRef, planById, priceFor } from '@/lib/billing/plans';

export const runtime = 'nodejs';

/**
 * One POST per plan button. Signed out, it sends you to signup and back to
 * pricing; signed in, it raises the invoice and returns you to the account.
 */
export async function POST(request: Request) {
  const form = await request.formData();
  const planId = String(form.get('plan') ?? '');
  const cadence = String(form.get('cadence') ?? 'monthly');

  if (!isPlanId(planId) || !isCadence(cadence)) {
    return NextResponse.redirect(new URL('/pricing?error=plan', request.url), 303);
  }

  const viewer = await getViewer();
  if (!viewer) {
    const next = `/pricing?plan=${planId}&cadence=${cadence}`;
    return NextResponse.redirect(new URL(`/signup?next=${encodeURIComponent(next)}`, request.url), 303);
  }

  const definition = planById(planId);
  if (!definition) {
    return NextResponse.redirect(new URL('/pricing?error=plan', request.url), 303);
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
  return NextResponse.redirect(new URL(`${target}&ref=${subscription.invoiceRef ?? ''}`, request.url), 303);
}

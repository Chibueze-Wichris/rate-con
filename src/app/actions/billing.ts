'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';

import { getViewer, isAdmin, requireViewer } from '@/lib/auth/guards';
import { getStore } from '@/lib/auth/store';
import { periodEndFrom } from '@/lib/billing/entitlement';

export async function activateInvoiceAction(formData: FormData): Promise<void> {
  const viewer = await getViewer();
  if (!isAdmin(viewer?.user)) redirect('/');

  const id = String(formData.get('subscriptionId') ?? '');
  const cadence = formData.get('cadence') === 'annual' ? 'annual' : 'monthly';
  if (!id) redirect('/admin');

  const store = await getStore();
  await store.activateSubscription(id, periodEndFrom(new Date(), cadence === 'annual' ? 365 : 30));

  revalidatePath('/admin');
  revalidatePath('/queue');
  revalidatePath('/account');
  redirect('/admin?activated=1');
}

export async function cancelSubscriptionAction(formData: FormData): Promise<void> {
  const viewer = await requireViewer('/account');
  const id = String(formData.get('subscriptionId') ?? '');
  if (!id) redirect('/account');

  const store = await getStore();
  await store.cancelSubscription(viewer.user.id, id);

  revalidatePath('/account');
  revalidatePath('/queue');
  redirect('/account?canceled=1');
}

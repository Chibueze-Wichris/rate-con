'use client';

import { useActionState } from 'react';

import { signInAction, signUpAction, type AuthState } from '@/app/actions/auth';

function ErrorLine({ state }: { state: AuthState }) {
  if (!state?.error) return null;
  return (
    <p className="form-error" role="alert">
      {state.error}
    </p>
  );
}

export function SignInForm({ next }: { next: string }) {
  const [state, action, pending] = useActionState(signInAction, null);

  return (
    <form action={action} className="auth-form">
      <input type="hidden" name="next" value={next} />
      <label className="field">
        <span>Work email</span>
        <input className="input" type="email" name="email" autoComplete="email" required />
      </label>
      <label className="field">
        <span>Password</span>
        <input className="input" type="password" name="password" autoComplete="current-password" required />
      </label>
      <ErrorLine state={state} />
      <button className="btn btn-accent" type="submit" disabled={pending}>
        {pending ? 'Signing in…' : 'Sign in'}
      </button>
    </form>
  );
}

export function SignUpForm({ next, plan }: { next: string; plan?: string }) {
  const [state, action, pending] = useActionState(signUpAction, null);

  return (
    <form action={action} className="auth-form">
      <input type="hidden" name="next" value={next} />
      {plan ? <input type="hidden" name="plan" value={plan} /> : null}
      <div className="field-row">
        <label className="field">
          <span>Work email</span>
          <input className="input" type="email" name="email" autoComplete="email" required />
        </label>
        <label className="field">
          <span>Your name</span>
          <input className="input" name="contactName" autoComplete="name" />
        </label>
      </div>
      <div className="field-row">
        <label className="field">
          <span>Brokerage</span>
          <input className="input" name="company" autoComplete="organization" />
        </label>
        <label className="field">
          <span>MC number</span>
          <input className="input" name="mcNumber" placeholder="MC-123456" />
        </label>
      </div>
      <div className="field-row">
        <label className="field">
          <span>Password (10+ characters)</span>
          <input className="input" type="password" name="password" autoComplete="new-password" minLength={10} required />
        </label>
        <label className="field">
          <span>Repeat password</span>
          <input className="input" type="password" name="confirm" autoComplete="new-password" minLength={10} required />
        </label>
      </div>
      <ErrorLine state={state} />
      <button className="btn btn-accent" type="submit" disabled={pending}>
        {pending ? 'Creating the account…' : 'Create account and pick a plan'}
      </button>
      <p className="form-note">
        No card is taken here. You get an invoice reference, and the pipeline opens when it clears — that is what
        keeps the guarantee honest in both directions.
      </p>
    </form>
  );
}

export function PlanButton({
  plan,
  cadence,
  label,
  className = 'btn btn-accent',
  disabled,
}: {
  plan: string;
  cadence: 'monthly' | 'annual';
  label: string;
  className?: string;
  disabled?: boolean;
}) {
  return (
    <form action="/api/checkout" method="post" style={{ marginTop: 'auto' }}>
      <input type="hidden" name="plan" value={plan} />
      <input type="hidden" name="cadence" value={cadence} />
      <button className={className} type="submit" disabled={disabled} style={{ width: '100%' }}>
        {label}
      </button>
    </form>
  );
}

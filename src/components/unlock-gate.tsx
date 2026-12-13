'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';

type Props = {
  atRisk: string;
  recoverable: string;
  held: string;
};

export function UnlockGate({ atRisk, recoverable, held }: Props) {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [company, setCompany] = useState('');
  const [loads, setLoads] = useState('200-1000');
  const [state, setState] = useState<'idle' | 'sending' | 'done' | 'error'>('idle');
  const [message, setMessage] = useState('');

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setState('sending');
    try {
      const response = await fetch('/api/leads', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, company, loadsPerMonth: loads }),
      });
      const payload = (await response.json()) as { ok?: boolean; error?: string };
      if (!response.ok || !payload.ok) {
        setState('error');
        setMessage(payload.error ?? 'That did not go through. Try again?');
        return;
      }
      setState('done');
      router.refresh();
    } catch {
      setState('error');
      setMessage('Network error. Try again?');
    }
  }

  if (state === 'done') {
    return (
      <div className="gate">
        <div>
          <h3>All ten packets are open.</h3>
          <p>
            {recoverable} recoverable, {held} held, {atRisk} at risk in total. Every line now shows its clause, its
            timestamps and its arithmetic — and each load has a dispute draft at the bottom.
          </p>
        </div>
        <div>
          <a className="btn btn-primary" href="/api/drafts">
            Download every draft
          </a>
          <p className="form-note">A single .txt with all ten letters, ready to review and send.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="gate" id="unlock">
      <div>
        <h3>You have seen three of ten evidence packets.</h3>
        <p>
          The remaining seven carry <strong>{atRisk} at risk</strong> — {recoverable} of it recoverable and {held}{' '}
          held — including a TONU billed on a load that delivered, a fuel surcharge on an all-in rate, an early
          arrival the carrier billed from the wrong end of the clock, and three charges the paperwork cannot settle
          either way. Add an email and they open immediately, with every dispute draft attached.
        </p>
        <p className="form-note" style={{ marginTop: 12 }}>
          One email, used to send you the audit. No sequence, no sales call unless you ask for one.
        </p>
      </div>

      <form onSubmit={submit}>
        <div style={{ display: 'grid', gap: 8 }}>
          <label className="sr-only" htmlFor="email">
            Work email
          </label>
          <input
            id="email"
            className="input"
            type="email"
            required
            placeholder="you@yourbrokerage.com"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
          />
          <div className="form-row">
            <label className="sr-only" htmlFor="company">
              Company
            </label>
            <input
              id="company"
              className="input"
              placeholder="Brokerage (optional)"
              value={company}
              onChange={(event) => setCompany(event.target.value)}
            />
            <label className="sr-only" htmlFor="loads">
              Loads per month
            </label>
            <select
              id="loads"
              className="input"
              value={loads}
              onChange={(event) => setLoads(event.target.value)}
              style={{ maxWidth: 170 }}
            >
              <option value="under-200">Under 200</option>
              <option value="200-1000">200–1,000</option>
              <option value="1000-3000">1,000–3,000</option>
              <option value="over-3000">3,000+</option>
            </select>
          </div>
          <button className="btn btn-accent" type="submit" disabled={state === 'sending'}>
            {state === 'sending' ? 'Unlocking…' : 'Unlock all 10 packets'}
          </button>
          {state === 'error' && (
            <p className="form-note" style={{ color: 'var(--risk)' }}>
              {message}
            </p>
          )}
        </div>
      </form>
    </div>
  );
}

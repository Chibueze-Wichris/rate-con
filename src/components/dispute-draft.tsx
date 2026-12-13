'use client';

import { useState } from 'react';

type Props = {
  subject: string;
  body: string;
  loadNumber: string;
};

export function DisputeDraft({ subject, body, loadNumber }: Props) {
  const [copied, setCopied] = useState(false);

  async function copy() {
    try {
      await navigator.clipboard.writeText(`Subject: ${subject}\n\n${body}`);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2200);
    } catch {
      setCopied(false);
    }
  }

  function download() {
    const blob = new Blob([`Subject: ${subject}\n\n${body}\n`], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = `dispute-${loadNumber}.txt`;
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="draft">
      <div className="draft-head">
        <div>
          <div className="block-label" style={{ marginBottom: 2 }}>
            Dispute draft · assembled from the citations above
          </div>
          <div style={{ fontSize: 13.5, fontWeight: 550 }}>{subject}</div>
        </div>
        <div style={{ display: 'flex', gap: 8 }}>
          <button className="btn btn-ghost btn-sm" onClick={copy} type="button">
            {copied ? 'Copied ✓' : 'Copy'}
          </button>
          <button className="btn btn-primary btn-sm" onClick={download} type="button">
            Download .txt
          </button>
        </div>
      </div>
      <pre className="draft-body">{body}</pre>
      <div className="draft-warning">
        <span>⚠</span>
        <span>
          Draft only. Nothing is sent from this app. Read it, change what you disagree with, and send it yourself.
        </span>
      </div>
    </div>
  );
}

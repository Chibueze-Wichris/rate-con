'use client';

export function PrintButton({ label = 'Save as PDF' }: { label?: string }) {
  return (
    <button className="btn btn-ghost btn-sm" type="button" onClick={() => window.print()}>
      {label}
    </button>
  );
}

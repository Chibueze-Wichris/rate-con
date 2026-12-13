import type { Metadata, Viewport } from 'next';

import './globals.css';

export const metadata: Metadata = {
  title: 'MarginGuard — the free 10-load margin leak audit',
  description:
    'Upload ten carrier invoices with their rate confirmations and PODs. Get a line-by-line three-way match: what was contractually valid, what to short-pay, and what to dispute, with the clause and timestamp attached to every dollar.',
};

export const viewport: Viewport = {
  themeColor: '#fbfaf6',
  width: 'device-width',
  initialScale: 1,
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}

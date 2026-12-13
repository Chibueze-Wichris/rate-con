import type { Metadata, Viewport } from 'next';

import './globals.css';

export const metadata: Metadata = {
  title: 'MarginGuard — the inbox watcher for carrier invoices',
  description:
    'One forwarding rule from your billing inbox. Every carrier invoice is matched against its rate confirmation and signed POD, and a Slack or Teams card names the mismatch, the clause and the number — with a dispute draft one click away.',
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

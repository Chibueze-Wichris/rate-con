import { getViewer } from '@/lib/auth/guards';
import { listWatchNotes } from '@/lib/cards';
import { laneLabel, watchLabel } from '@/lib/watch';

function cell(value: string | number): string {
  const text = String(value);
  return /[",\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

/** Annual-only: the file an AP team actually hands to the controller. */
export async function GET() {
  const viewer = await getViewer();
  if (!viewer) return new Response('Sign in first.', { status: 401 });
  if (!viewer.access) return new Response('An active subscription is required.', { status: 402 });
  if (viewer.subscription?.cadence !== 'annual') {
    return new Response('The accounting export is part of the annual plan.', { status: 403 });
  }

  const notes = await listWatchNotes(viewer.user.id);
  const rows = [
    ['carrier', 'lane', 'charge', 'times_seen', 'at_risk_usd', 'last_action', 'last_load', 'last_seen'],
    ...notes.map((note) => [
      note.carrier,
      laneLabel(note),
      watchLabel(note.chargeKind),
      String(note.occurrences),
      (note.atRiskCents / 100).toFixed(2),
      note.lastAction,
      note.lastLoad ?? '',
      note.lastSeen.toISOString().slice(0, 10),
    ]),
  ];

  const csv = rows.map((row) => row.map(cell).join(',')).join('\n');

  return new Response(csv, {
    headers: {
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': 'attachment; filename="marginguard-watch-notes.csv"',
      'Cache-Control': 'no-store',
    },
  });
}

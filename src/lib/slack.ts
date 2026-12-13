import type { Card } from '@/lib/cards';
import { cents, formatUsd } from '@/lib/money';

export type Delivery = { ok: boolean; transport: 'slack' | 'teams' | 'none'; status?: number; error?: string };

const STATUS_VERB: Record<Card['status'], string> = {
  open: 'Needs a decision',
  approved: 'Approved to pay',
  short_paid: 'Short-paid',
  disputed: 'Dispute drafted',
  held: 'Held for evidence',
};

export function cardUrl(card: Card, origin: string): string {
  return `${origin.replace(/\/+$/, '')}/cards/${card.loadNumber}`;
}

/** The card AP sees in chat: what it is, what it costs, one button. */
export function slackPayload(card: Card, url: string) {
  const lane = [card.origin, card.dest].filter(Boolean).join(' → ') || 'lane not recorded';
  return {
    text: `${card.loadNumber} · ${card.carrier} · ${formatUsd(cents(card.atRiskCents))} at risk`,
    blocks: [
      {
        type: 'header',
        text: { type: 'plain_text', text: `${card.loadNumber} · ${card.carrier}`, emoji: false },
      },
      {
        type: 'section',
        fields: [
          { type: 'mrkdwn', text: `*Invoiced*\n${formatUsd(cents(card.invoiceCents))}` },
          { type: 'mrkdwn', text: `*At risk*\n${formatUsd(cents(card.atRiskCents))}` },
          { type: 'mrkdwn', text: `*Lane*\n${lane}` },
          { type: 'mrkdwn', text: `*Status*\n${STATUS_VERB[card.status]}` },
        ],
      },
      {
        type: 'actions',
        elements: [
          {
            type: 'button',
            text: { type: 'plain_text', text: 'Open the evidence packet', emoji: false },
            url,
            style: 'primary',
          },
        ],
      },
      {
        type: 'context',
        elements: [{ type: 'mrkdwn', text: 'Draft only. MarginGuard never sends anything to a carrier.' }],
      },
    ],
  };
}

export function teamsPayload(card: Card, url: string) {
  const lane = [card.origin, card.dest].filter(Boolean).join(' → ') || 'lane not recorded';
  return {
    '@type': 'MessageCard',
    '@context': 'https://schema.org/extensions',
    summary: `${card.loadNumber} at risk`,
    themeColor: card.atRiskCents > 0 ? 'B42318' : '067647',
    title: `${card.loadNumber} · ${card.carrier}`,
    sections: [
      {
        facts: [
          { name: 'Invoiced', value: formatUsd(cents(card.invoiceCents)) },
          { name: 'At risk', value: formatUsd(cents(card.atRiskCents)) },
          { name: 'Lane', value: lane },
          { name: 'Status', value: STATUS_VERB[card.status] },
        ],
        text: 'Draft only. MarginGuard never sends anything to a carrier.',
      },
    ],
    potentialAction: [
      {
        '@type': 'OpenUri',
        name: 'Open the evidence packet',
        targets: [{ os: 'default', uri: url }],
      },
    ],
  };
}

/**
 * Live delivery only. There is no dry-run branch: if no webhook is configured
 * the caller gets an error it has to show the user.
 */
export async function deliverCard(card: Card, origin: string): Promise<Delivery> {
  const slack = process.env.SLACK_WEBHOOK_URL?.trim();
  const teams = process.env.TEAMS_WEBHOOK_URL?.trim();
  const url = cardUrl(card, origin);

  if (slack) {
    const response = await fetch(slack, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(slackPayload(card, url)),
    });
    if (!response.ok) {
      return { ok: false, transport: 'slack', status: response.status, error: await response.text().catch(() => '') };
    }
    return { ok: true, transport: 'slack', status: response.status };
  }

  if (teams) {
    const response = await fetch(teams, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(teamsPayload(card, url)),
    });
    if (!response.ok) {
      return { ok: false, transport: 'teams', status: response.status, error: await response.text().catch(() => '') };
    }
    return { ok: true, transport: 'teams', status: response.status };
  }

  return { ok: false, transport: 'none', error: 'Neither SLACK_WEBHOOK_URL nor TEAMS_WEBHOOK_URL is set.' };
}

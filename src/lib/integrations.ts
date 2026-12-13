export type IntegrationId = 'database' | 'resend' | 'slack' | 'teams' | 'gemini' | 'openrouter';

export type Integration = {
  readonly id: IntegrationId;
  readonly name: string;
  readonly env: readonly string[];
  readonly configured: boolean;
  readonly gate: string;
  readonly what: string;
  readonly without: string;
  readonly docs: string;
  readonly optional?: boolean;
};

function present(...names: string[]): boolean {
  return names.every((name) => {
    const value = process.env[name];
    return typeof value === 'string' && value.trim().length > 0;
  });
}

/**
 * Every integration is live-only: if the key is missing the pipeline refuses
 * the work and says which key. There is no simulated delivery path anywhere
 * in this codebase.
 */
export function integrations(): Integration[] {
  return [
    {
      id: 'database',
      name: 'Postgres (accounts, cards, watch notes)',
      env: ['DATABASE_URL'],
      configured: present('DATABASE_URL'),
      gate: 'Accounts, sign-in, cards and the watch-note ledger all read and write here. Without it nothing persists and nothing runs.',
      what: 'Supabase or Neon free tier. Copy the pooled connection string, it includes the password.',
      without: 'Sign-in is unavailable and the pipeline will not accept a card.',
      docs: 'https://supabase.com/dashboard/project/_/settings/database',
    },
    {
      id: 'resend',
      name: 'Resend inbound email',
      env: ['RESEND_API_KEY', 'RESEND_WEBHOOK_SECRET'],
      configured: present('RESEND_API_KEY', 'RESEND_WEBHOOK_SECRET'),
      gate: 'The forwarding address is the product. No inbound webhook, no invoices.',
      what: 'Create an inbound domain, point the MX record at Resend, and let brokers forward their billing inbox.',
      without: 'Invoices cannot arrive. The queue only holds the seeded demo tenant.',
      docs: 'https://resend.com/docs/dashboard/receiving/introduction',
    },
    {
      id: 'slack',
      name: 'Slack incoming webhook',
      env: ['SLACK_WEBHOOK_URL'],
      configured: present('SLACK_WEBHOOK_URL'),
      gate: 'The card has to land where AP already works. Delivery is not simulated.',
      what: 'Slack app → Incoming Webhooks → add to the #freight-billing channel → copy the URL.',
      without: 'Cards render in the queue but cannot be delivered to chat.',
      docs: 'https://api.slack.com/messaging/webhooks',
    },
    {
      id: 'teams',
      name: 'Microsoft Teams workflow webhook',
      env: ['TEAMS_WEBHOOK_URL'],
      configured: present('TEAMS_WEBHOOK_URL'),
      gate: 'Same card, for brokerages that live in Teams.',
      what: 'Channel → Workflows → "Post to a channel when a webhook request is received" → copy the URL.',
      without: 'Slack is used if configured; otherwise no chat delivery.',
      docs: 'https://learn.microsoft.com/en-us/microsoftteams/platform/webhooks-and-connectors/how-to/add-incoming-webhook',
      optional: true,
    },
    {
      id: 'gemini',
      name: 'Gemini 2.5 Flash (document extraction)',
      env: ['GEMINI_API_KEY'],
      configured: present('GEMINI_API_KEY'),
      gate: 'Scanned invoices and handwritten PODs have to be read by a vision model. Arithmetic never touches it.',
      what: 'Google AI Studio free tier key. The model returns typed fields only; the engine does every calculation.',
      without: 'No extraction, so no new card can be assembled from an email.',
      docs: 'https://aistudio.google.com/apikey',
    },
    {
      id: 'openrouter',
      name: 'OpenRouter (scanned-text fallback)',
      env: ['OPENROUTER_API_KEY'],
      configured: present('OPENROUTER_API_KEY'),
      gate: 'Fallback extractor when Gemini is rate limited or a document is text-only.',
      what: 'Free-tier OpenRouter key; the prompt is the same JSON contract.',
      without: 'Gemini is used alone. Extraction still works, with less resilience.',
      docs: 'https://openrouter.ai/keys',
      optional: true,
    },
  ];
}

export function integrationById(id: IntegrationId): Integration | undefined {
  return integrations().find((entry) => entry.id === id);
}

export function missingIntegrations(): Integration[] {
  return integrations().filter((entry) => !entry.configured && !entry.optional);
}

/** The four things a forwarded invoice actually needs. */
export function pipelineReady(): boolean {
  const status = Object.fromEntries(integrations().map((entry) => [entry.id, entry.configured]));
  return Boolean(status.database && status.resend && status.gemini && (status.slack || status.teams));
}

export function inboundDomain(): string {
  return process.env.INBOUND_DOMAIN?.trim() || 'inbound.marginguard.app';
}

export function inboundAddress(slug: string): string {
  return `${slug}@${inboundDomain()}`;
}

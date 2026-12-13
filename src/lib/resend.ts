import { createHmac, timingSafeEqual } from 'node:crypto';

/**
 * Resend signs inbound webhooks the Svix way: HMAC-SHA256 over
 * `${id}.${timestamp}.${body}`, base64, keyed with the base64 part of the
 * `whsec_…` secret.
 */
export function verifyResendSignature(rawBody: string, headers: Headers, secret: string, toleranceSeconds = 300): { ok: boolean; reason?: string } {
  const id = headers.get('svix-id');
  const timestamp = headers.get('svix-timestamp');
  const signature = headers.get('svix-signature');

  if (!id || !timestamp || !signature) return { ok: false, reason: 'missing svix headers' };

  const age = Math.abs(Date.now() / 1000 - Number(timestamp));
  if (!Number.isFinite(age) || age > toleranceSeconds) return { ok: false, reason: 'stale timestamp' };

  const key = Buffer.from(secret.replace(/^whsec_/, ''), 'base64');
  const expected = createHmac('sha256', key).update(`${id}.${timestamp}.${rawBody}`).digest('base64');
  const expectedBuffer = Buffer.from(expected);

  const candidates = signature
    .split(' ')
    .map((part) => part.trim())
    .filter((part) => part.startsWith('v1,'))
    .map((part) => Buffer.from(part.slice(3)));

  const matched = candidates.some((candidate) => {
    if (candidate.length !== expectedBuffer.length) return false;
    try {
      return timingSafeEqual(candidate, expectedBuffer);
    } catch {
      return false;
    }
  });

  return matched ? { ok: true } : { ok: false, reason: 'signature mismatch' };
}

export type InboundAttachment = {
  filename?: string;
  contentType?: string;
  content?: string;
  download_url?: string;
  id?: string;
};

export type InboundEmail = {
  to: string[];
  from: string;
  subject: string;
  emailId: string;
  text: string;
  attachments: InboundAttachment[];
};

/** Resend's inbound event shape, flattened and forgiving. */
export function parseInboundEvent(payload: unknown): InboundEmail | null {
  const data = (payload as { data?: Record<string, unknown> })?.data;
  if (!data) return null;

  const to = Array.isArray(data.to) ? data.to.filter((entry): entry is string => typeof entry === 'string') : [];
  const attachments = Array.isArray(data.attachments)
    ? (data.attachments as InboundAttachment[]).filter((entry) => entry && typeof entry === 'object')
    : [];

  return {
    to: to.map((entry) => entry.trim().toLowerCase()),
    from: typeof data.from === 'string' ? data.from : '',
    subject: typeof data.subject === 'string' ? data.subject : '',
    emailId: typeof data.email_id === 'string' ? data.email_id : '',
    text: typeof data.text === 'string' ? data.text : '',
    attachments,
  };
}

/** Resend hands us base64 or a signed download URL; both end up as base64. */
export async function attachmentBytes(attachment: InboundAttachment): Promise<{ base64: string; contentType: string; filename: string } | null> {
  const contentType = attachment.contentType || 'application/pdf';
  const filename = attachment.filename || 'document.pdf';

  if (attachment.content) return { base64: attachment.content, contentType, filename };
  if (!attachment.download_url) return null;

  const response = await fetch(attachment.download_url);
  if (!response.ok) return null;
  const buffer = Buffer.from(await response.arrayBuffer());
  return { base64: buffer.toString('base64'), contentType, filename };
}

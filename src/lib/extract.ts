import type { Invoice, InvoiceLine, Pod, PodStop, RateCon } from '@/lib/domain';
import { cents, type Cents } from '@/lib/money';

export class ExtractionUnavailable extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ExtractionUnavailable';
  }
}

export type AttachmentInput = { base64: string; contentType: string; filename: string };

export type Extracted = {
  loadNumber: string | null;
  rateCon: RateCon;
  invoice: Invoice;
  pod: Pod;
  model: string;
  warnings: string[];
};

const INSTRUCTION = `You are a freight document reader. Three PDFs arrive for one load: a rate confirmation,
a carrier invoice and a proof of delivery. Return ONE JSON object, no prose, matching this contract:

{
  "loadNumber": string,
  "rateCon": {
    "loadNumber": string, "revision": number, "issuedOn": "YYYY-MM-DD",
    "carrier": {"name": string, "mcNumber": string},
    "broker": {"name": string},
    "stops": [{"sequence": number, "type": "pickup"|"delivery", "facility": string, "city": string, "state": string, "appointment": "YYYY-MM-DDTHH:MM:00"}],
    "linehaulCents": integer, "fuelIncluded": boolean, "fuelCents": integer|null,
    "totalToCarrierCents": integer, "paymentTermsDays": integer,
    "accessorials": {
      "detention": null | {"freeHours": number, "hourlyRateCents": integer, "maxChargeCents": integer|null,
        "clock": "arrival"|"checkIn"|"appointment"|"laterOfAppointmentAndCheckIn",
        "noticeRequiredBeforeFreeTimeExpires": boolean, "requiresFacilitySignature": boolean, "clauseText": string},
      "tonuCents": integer|null, "layoverCentsPerDay": integer|null, "lumperCapCents": integer|null,
      "lumperRequiresReceipt": boolean, "liftgateAuthorized": boolean, "extraStopCents": integer|null,
      "requiresPreApproval": boolean, "clauseText": string
    }
  },
  "invoice": {
    "invoiceNumber": string, "loadNumber": string, "carrierName": string, "invoiceDate": "YYYY-MM-DD",
    "lines": [{"lineNo": number, "kind": "linehaul"|"fuel"|"detention"|"layover"|"liftgate"|"lumper"|"tonu"|"extraStop"|"residential"|"unknown",
      "rawDescription": string, "quantity": number, "unit": "flat"|"hour"|"day"|"mile", "rateCents": integer|null, "amountCents": integer}],
    "totalCents": integer
  },
  "pod": {
    "signed": boolean, "signerName": string|null,
    "stops": [{"type": "pickup"|"delivery", "facility": string, "appointment": string|null,
      "arrival": string|null, "checkIn": string|null, "departure": string|null,
      "signaturePresent": boolean, "notes": [string]}]
  }
}

Rules: every money value is integer cents. Never compute a total the document does not print —
copy what is printed. Quote clause text verbatim, including its wording about free time and caps.
If a field is absent, use null and add nothing.`;

const GEMINI_URL = 'https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent';

async function callGemini(attachments: AttachmentInput[]): Promise<{ text: string; model: string }> {
  const key = process.env.GEMINI_API_KEY?.trim();
  if (!key) throw new ExtractionUnavailable('GEMINI_API_KEY is not set.');

  const response = await fetch(`${GEMINI_URL}?key=${encodeURIComponent(key)}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      contents: [
        {
          role: 'user',
          parts: [
            { text: INSTRUCTION },
            ...attachments.map((attachment) => ({
              inlineData: { mimeType: attachment.contentType, data: attachment.base64 },
            })),
          ],
        },
      ],
      generationConfig: { temperature: 0, responseMimeType: 'application/json', maxOutputTokens: 8192 },
    }),
  });

  if (!response.ok) {
    throw new ExtractionUnavailable(`Gemini ${response.status}: ${(await response.text()).slice(0, 300)}`);
  }

  const payload = (await response.json()) as {
    candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
  };
  const text = payload.candidates?.[0]?.content?.parts?.map((part) => part.text ?? '').join('') ?? '';
  if (!text.trim()) throw new ExtractionUnavailable('Gemini returned no text.');
  return { text, model: 'gemini-2.5-flash' };
}

/**
 * OpenRouter is the fallback for text-only scans. It cannot see a PDF raster,
 * so it is only useful when a text layer came through with the attachment.
 */
async function callOpenRouter(text: string): Promise<{ text: string; model: string }> {
  const key = process.env.OPENROUTER_API_KEY?.trim();
  if (!key) throw new ExtractionUnavailable('OPENROUTER_API_KEY is not set.');

  const response = await fetch('https://openrouter.ai/api/v1/chat/completions', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${key}` },
    body: JSON.stringify({
      model: process.env.OPENROUTER_MODEL || 'meta-llama/llama-3.3-70b-instruct:free',
      temperature: 0,
      messages: [
        { role: 'system', content: INSTRUCTION },
        { role: 'user', content: text.slice(0, 48_000) },
      ],
      response_format: { type: 'json_object' },
    }),
  });

  if (!response.ok) {
    throw new ExtractionUnavailable(`OpenRouter ${response.status}: ${(await response.text()).slice(0, 300)}`);
  }

  const payload = (await response.json()) as { choices?: Array<{ message?: { content?: string } }> };
  const content = payload.choices?.[0]?.message?.content ?? '';
  if (!content.trim()) throw new ExtractionUnavailable('OpenRouter returned no text.');
  return { text: content, model: 'openrouter' };
}

const int = (value: unknown, fallback = 0): number => {
  const number = typeof value === 'number' ? value : Number(value);
  return Number.isFinite(number) ? Math.round(number) : fallback;
};
const money = (value: unknown, fallback = 0): Cents => cents(int(value, fallback));
const optionalMoney = (value: unknown): Cents | null =>
  value === null || value === undefined || value === '' ? null : money(value);
const str = (value: unknown, fallback = ''): string => (typeof value === 'string' ? value : fallback);
const bool = (value: unknown, fallback = false): boolean => (typeof value === 'boolean' ? value : fallback);
const iso = (value: unknown): string | undefined => (typeof value === 'string' && value.length >= 10 ? value : undefined);
const list = (value: unknown): unknown[] => (Array.isArray(value) ? value : []);

const KINDS = new Set([
  'linehaul', 'fuel', 'detention', 'layover', 'liftgate', 'lumper', 'tonu', 'extraStop', 'residential', 'unknown',
]);
const UNITS = new Set(['flat', 'hour', 'day', 'mile']);
const CLOCKS = new Set(['arrival', 'checkIn', 'appointment', 'laterOfAppointmentAndCheckIn']);

/** Coerce the model's JSON into the domain types the engine already trusts. */
export function coerce(raw: Record<string, unknown>): Omit<Extracted, 'model'> {
  const warnings: string[] = [];
  const rateConRaw = (raw.rateCon ?? {}) as Record<string, unknown>;
  const invoiceRaw = (raw.invoice ?? {}) as Record<string, unknown>;
  const podRaw = (raw.pod ?? {}) as Record<string, unknown>;
  const accessorials = (rateConRaw.accessorials ?? {}) as Record<string, unknown>;
  const detentionRaw = accessorials.detention as Record<string, unknown> | null | undefined;

  const loadNumber = str(rateConRaw.loadNumber ?? invoiceRaw.loadNumber ?? raw.loadNumber, '').trim() || null;
  if (!loadNumber) warnings.push('No load number on any document.');

  const stops = list(rateConRaw.stops).map((entry, index) => {
    const stop = entry as Record<string, unknown>;
    return {
      sequence: int(stop.sequence, index + 1),
      type: stop.type === 'delivery' ? ('delivery' as const) : ('pickup' as const),
      facility: str(stop.facility, 'Unknown facility'),
      city: str(stop.city, '—'),
      state: str(stop.state, '--').slice(0, 2).toUpperCase(),
      appointment: iso(stop.appointment),
    };
  });

  const rateCon: RateCon = {
    loadNumber: loadNumber ?? 'UNKNOWN',
    revision: int(rateConRaw.revision, 1),
    issuedOn: str(rateConRaw.issuedOn, ''),
    broker: { name: str((rateConRaw.broker as Record<string, unknown>)?.name, 'Broker'), mcNumber: str((rateConRaw.broker as Record<string, unknown>)?.mcNumber, '') },
    carrier: { name: str((rateConRaw.carrier as Record<string, unknown>)?.name, str(invoiceRaw.carrierName, 'Carrier')), mcNumber: str((rateConRaw.carrier as Record<string, unknown>)?.mcNumber, '') },
    stops,
    linehaulCents: money(rateConRaw.linehaulCents),
    fuelIncluded: bool(rateConRaw.fuelIncluded),
    fuelCents: optionalMoney(rateConRaw.fuelCents),
    totalToCarrierCents: money(rateConRaw.totalToCarrierCents),
    accessorials: {
      detention: detentionRaw
        ? {
            freeHours: Number(detentionRaw.freeHours ?? 0),
            hourlyRateCents: money(detentionRaw.hourlyRateCents),
            maxChargeCents: optionalMoney(detentionRaw.maxChargeCents),
            clock: CLOCKS.has(str(detentionRaw.clock)) ? (detentionRaw.clock as 'arrival') : 'laterOfAppointmentAndCheckIn',
            noticeRequiredBeforeFreeTimeExpires: bool(detentionRaw.noticeRequiredBeforeFreeTimeExpires),
            requiresFacilitySignature: bool(detentionRaw.requiresFacilitySignature),
            clauseText: str(detentionRaw.clauseText),
          }
        : null,
      tonuCents: optionalMoney(accessorials.tonuCents),
      layoverCentsPerDay: optionalMoney(accessorials.layoverCentsPerDay),
      lumperCapCents: optionalMoney(accessorials.lumperCapCents),
      lumperRequiresReceipt: bool(accessorials.lumperRequiresReceipt),
      liftgateAuthorized: bool(accessorials.liftgateAuthorized),
      extraStopCents: optionalMoney(accessorials.extraStopCents),
      requiresPreApproval: bool(accessorials.requiresPreApproval),
      clauseText: str(accessorials.clauseText),
    },
    paymentTermsDays: int(rateConRaw.paymentTermsDays, 30),
    documentPath: '#',
  };

  const lines: InvoiceLine[] = list(invoiceRaw.lines).map((entry, index) => {
    const line = entry as Record<string, unknown>;
    return {
      lineNo: int(line.lineNo, index + 1),
      kind: KINDS.has(str(line.kind)) ? (line.kind as InvoiceLine['kind']) : 'unknown',
      rawDescription: str(line.rawDescription, 'Line item'),
      quantity: Number(line.quantity ?? 1),
      unit: UNITS.has(str(line.unit)) ? (line.unit as InvoiceLine['unit']) : 'flat',
      rateCents: optionalMoney(line.rateCents),
      amountCents: money(line.amountCents),
    };
  });

  const invoice: Invoice = {
    invoiceNumber: str(invoiceRaw.invoiceNumber, 'UNKNOWN'),
    loadNumber: str(invoiceRaw.loadNumber, loadNumber ?? 'UNKNOWN'),
    carrierName: str(invoiceRaw.carrierName, rateCon.carrier.name),
    invoiceDate: str(invoiceRaw.invoiceDate, ''),
    lines,
    totalCents: money(invoiceRaw.totalCents, lines.reduce((total, line) => total + line.amountCents, 0)),
    documentPath: '#',
  };

  const podStops: PodStop[] = list(podRaw.stops).map((entry) => {
    const stop = entry as Record<string, unknown>;
    return {
      type: stop.type === 'pickup' ? ('pickup' as const) : ('delivery' as const),
      facility: str(stop.facility, 'Unknown facility'),
      appointment: iso(stop.appointment),
      arrival: iso(stop.arrival),
      checkIn: iso(stop.checkIn),
      departure: iso(stop.departure),
      signedBy: typeof stop.signedBy === 'string' ? stop.signedBy : undefined,
      signaturePresent: bool(stop.signaturePresent),
      notes: list(stop.notes).map((note) => str(note)).filter(Boolean),
    };
  });

  const pod: Pod = {
    loadNumber: loadNumber ?? 'UNKNOWN',
    signed: bool(podRaw.signed, podStops.some((stop) => stop.signaturePresent)),
    signerName: typeof podRaw.signerName === 'string' ? podRaw.signerName : undefined,
    lumperReceiptAttached: bool(podRaw.lumperReceiptAttached),
    detentionFormAttached: bool(podRaw.detentionFormAttached),
    stops: podStops,
    documentPath: '#',
  };

  if (lines.length === 0) warnings.push('No invoice lines were read.');
  if (!pod.stops.length) warnings.push('No POD stops were read.');

  return { loadNumber, rateCon, invoice, pod, warnings };
}

/** Gemini first, OpenRouter only if a text layer came with the email. */
export async function extractDocuments(attachments: AttachmentInput[], textLayer?: string): Promise<Extracted> {
  let attempt: { text: string; model: string };

  try {
    attempt = await callGemini(attachments);
  } catch (error) {
    if (textLayer && process.env.OPENROUTER_API_KEY) {
      attempt = await callOpenRouter(textLayer);
    } else {
      throw error;
    }
  }

  let parsed: Record<string, unknown>;
  try {
    parsed = JSON.parse(attempt.text) as Record<string, unknown>;
  } catch {
    throw new ExtractionUnavailable('The extractor did not return JSON.');
  }

  return { ...coerce(parsed), model: attempt.model };
}

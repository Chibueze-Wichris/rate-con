import type { Cents } from './money';

export type ISODateTime = string;

export type Party = {
  readonly name: string;
  readonly mcNumber: string;
  readonly dotNumber?: string;
  readonly address?: string;
  readonly contactName?: string;
  readonly phone?: string;
  readonly email?: string;
};

export type StopRef = {
  readonly sequence: number;
  readonly type: 'pickup' | 'delivery';
  readonly facility: string;
  readonly city: string;
  readonly state: string;
  readonly appointment?: ISODateTime;
  readonly reference?: string;
};

/**
 * Where the detention clock starts. Rate cons disagree about this and the
 * disagreement is worth real money, so it is a field, not a convention.
 */
export type DetentionClock =
  | 'arrival'
  | 'checkIn'
  | 'appointment'
  | 'laterOfAppointmentAndCheckIn';

export type DetentionTerms = {
  readonly freeHours: number;
  readonly hourlyRateCents: Cents;
  /** Null means the rate con set no cap. */
  readonly maxChargeCents: Cents | null;
  readonly clock: DetentionClock;
  readonly noticeRequiredBeforeFreeTimeExpires: boolean;
  readonly requiresFacilitySignature: boolean;
  /** The exact printed clause, quoted back as the citation. */
  readonly clauseText: string;
};

export type AccessorialTerms = {
  /** Null means the rate confirmation is silent on detention. */
  readonly detention: DetentionTerms | null;
  readonly tonuCents: Cents | null;
  readonly layoverCentsPerDay: Cents | null;
  readonly lumperCapCents: Cents | null;
  readonly lumperRequiresReceipt: boolean;
  readonly liftgateAuthorized: boolean;
  readonly extraStopCents: Cents | null;
  readonly requiresPreApproval: boolean;
  readonly clauseText: string;
};

export type RateCon = {
  readonly loadNumber: string;
  readonly revision: number;
  readonly issuedOn: string;
  readonly broker: Party;
  readonly carrier: Party;
  readonly stops: readonly StopRef[];
  readonly linehaulCents: Cents;
  readonly fuelIncluded: boolean;
  readonly fuelCents: Cents | null;
  readonly totalToCarrierCents: Cents;
  readonly accessorials: AccessorialTerms;
  readonly paymentTermsDays: number;
  readonly documentPath: string;
};

export type AccessorialKind =
  | 'linehaul'
  | 'fuel'
  | 'detention'
  | 'layover'
  | 'liftgate'
  | 'lumper'
  | 'tonu'
  | 'extraStop'
  | 'residential'
  | 'unknown';

export type InvoiceLine = {
  readonly lineNo: number;
  readonly kind: AccessorialKind;
  readonly rawDescription: string;
  readonly quantity: number;
  readonly unit: 'flat' | 'hour' | 'day' | 'mile';
  readonly rateCents: Cents | null;
  readonly amountCents: Cents;
};

export type Invoice = {
  readonly invoiceNumber: string;
  readonly loadNumber: string;
  readonly carrierName: string;
  readonly invoiceDate: string;
  readonly remitTo?: string;
  readonly lines: readonly InvoiceLine[];
  readonly totalCents: Cents;
  readonly documentPath: string;
};

export type PodStop = {
  readonly type: 'pickup' | 'delivery';
  readonly facility: string;
  readonly appointment?: ISODateTime;
  readonly arrival?: ISODateTime;
  readonly checkIn?: ISODateTime;
  readonly departure?: ISODateTime;
  readonly signedBy?: string;
  readonly signaturePresent: boolean;
  readonly notes: readonly string[];
};

export type Pod = {
  readonly loadNumber: string;
  readonly signed: boolean;
  readonly signerName?: string;
  readonly deliveredOn?: string;
  readonly stops: readonly PodStop[];
  readonly lumperReceiptAttached: boolean;
  readonly detentionFormAttached: boolean;
  readonly documentPath: string;
};

export type RuleId =
  | 'linehaul-match'
  | 'linehaul-mismatch'
  | 'fuel-included'
  | 'fuel-mismatch'
  | 'detention-math'
  | 'detention-clock'
  | 'detention-cap'
  | 'detention-rate'
  | 'detention-no-terms'
  | 'detention-no-evidence'
  | 'detention-no-notice'
  | 'lumper-no-receipt'
  | 'lumper-cap'
  | 'lumper-no-preapproval'
  | 'liftgate-unauthorized'
  | 'tonu-delivered'
  | 'tonu-not-agreed'
  | 'accessorial-not-agreed'
  | 'duplicate-invoice'
  | 'unknown-accessorial';

export type Citation = {
  readonly document: 'rate-con' | 'invoice' | 'pod';
  readonly field: string;
  readonly quote: string;
};

export type MathStep = {
  readonly label: string;
  readonly expression: string;
  readonly amountCents?: Cents;
};

export type LineVerdictBase = {
  readonly lineNo: number;
  readonly kind: AccessorialKind;
  readonly description: string;
  readonly invoicedCents: Cents;
  readonly citations: readonly Citation[];
};

export type LineVerdict =
  | (LineVerdictBase & {
      readonly status: 'approve';
      readonly allowedCents: Cents;
      readonly note?: string;
    })
  | (LineVerdictBase & {
      readonly status: 'shortPay';
      readonly allowedCents: Cents;
      readonly varianceCents: Cents;
      readonly rule: RuleId;
      readonly reasons: readonly string[];
      readonly math: readonly MathStep[];
    })
  | (LineVerdictBase & {
      readonly status: 'dispute';
      readonly allowedCents: 0;
      readonly varianceCents: Cents;
      readonly rule: RuleId;
      readonly reasons: readonly string[];
      readonly math: readonly MathStep[];
    })
  | (LineVerdictBase & {
      readonly status: 'needsEvidence';
      readonly allowedCents: 0;
      readonly heldCents: Cents;
      readonly rule: RuleId;
      readonly reasons: readonly string[];
      readonly missing: readonly string[];
      readonly math: readonly MathStep[];
    });

export type LoadVerdict = 'clean' | 'recoverable' | 'review';

export type AuditTotals = {
  readonly invoicedCents: Cents;
  readonly approvedCents: Cents;
  readonly recoverableCents: Cents;
  readonly heldCents: Cents;
  readonly atRiskCents: Cents;
};

export type LoadAudit = {
  readonly loadNumber: string;
  readonly carrierName: string;
  readonly invoiceNumber: string;
  readonly invoiceDate: string;
  readonly verdict: LoadVerdict;
  readonly lines: readonly LineVerdict[];
  readonly totals: AuditTotals;
  readonly documents: {
    readonly rateCon: string;
    readonly invoice: string;
    readonly pod: string;
  };
};

export type MatchInput = {
  readonly rateCon: RateCon;
  readonly invoice: Invoice;
  readonly pod: Pod;
  /** Previously submitted invoices for the same carrier, used for duplicate detection. */
  readonly priorInvoices?: readonly Invoice[];
};

import raw from '@/data/loads.json';
import type { Invoice, LoadAudit, Pod, RateCon } from './domain';
import { matchLoad } from './match';

export type CorpusLoad = {
  readonly loadNumber: string;
  readonly rateCon: RateCon;
  readonly invoice: Invoice;
  readonly pod: Pod;
  readonly priorInvoices: readonly Invoice[];
};

/**
 * The ten-load sample corpus. JSON numbers are integer cents; the brand is a
 * compile-time fiction, so the cast is confined to this one boundary.
 */
export const CORPUS: readonly CorpusLoad[] = raw as unknown as readonly CorpusLoad[];

export function auditCorpus(): readonly LoadAudit[] {
  return CORPUS.map((load) =>
    matchLoad({
      rateCon: load.rateCon,
      invoice: load.invoice,
      pod: load.pod,
      priorInvoices: load.priorInvoices,
    }),
  );
}

export function auditLoad(loadNumber: string): LoadAudit | undefined {
  const load = CORPUS.find((candidate) => candidate.loadNumber === loadNumber);
  if (!load) return undefined;
  return matchLoad({
    rateCon: load.rateCon,
    invoice: load.invoice,
    pod: load.pod,
    priorInvoices: load.priorInvoices,
  });
}

export function findLoad(loadNumber: string): CorpusLoad | undefined {
  return CORPUS.find((candidate) => candidate.loadNumber === loadNumber);
}

/** The three loads whose full evidence packet is shown before the email gate. */
export const FREE_PREVIEW_LOADS = ['MG-4472', 'MG-4473', 'MG-4475'] as const;

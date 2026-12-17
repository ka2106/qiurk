import type { DogovorRow, Ks2Row, OplataRow, QiurkSummary, UpdRow } from '../types/qiurk';

export type Ks2Bucket = 'paid' | 'awaiting' | 'termination' | 'work';

export interface PaymentPurposeEntry {
  name: string;
  count: number;
  sum: number;
}

export const KS2_STATUS: {
  paid: string;
  awaitingKs: string;
  termination: string;
};

export function normalizeStatus(value: unknown): string;
export function classifyKs2Status(status: string | null | undefined): Ks2Bucket;
export function monthKey(value: string | null | undefined, maxYear?: number): string | null;
export function monthRange(start: string, end: string, maxMonths?: number): string[];
export function aggregatePaymentPurposes(
  activeIds: Set<number>,
  rows: OplataRow[],
): PaymentPurposeEntry[];
export function groupPaymentPurposes(entries: PaymentPurposeEntry[]): PaymentPurposeEntry[];
export function buildSummary(input: {
  contracts: DogovorRow[];
  ks2: Ks2Row[];
  upd: UpdRow[];
  oplaty: OplataRow[];
  meta?: { exportedAt?: string } | null;
}): QiurkSummary;

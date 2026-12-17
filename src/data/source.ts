import type {
  DogovorRow,
  Ks2Row,
  OplataRow,
  QiurkMeta,
  QiurkSummary,
  RelatedData,
  UpdRow,
} from '../types/qiurk';

const DATA_BASE = `${import.meta.env.BASE_URL}data/`;

type RawRow = Record<string, unknown>;

function asString(value: unknown): string {
  if (value === null || value === undefined) return '';
  return typeof value === 'string' ? value.trim() : String(value).trim();
}

function asNumber(value: unknown): number | null {
  if (typeof value === 'number') return Number.isFinite(value) ? value : null;
  if (typeof value === 'string' && value.trim() !== '') {
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : null;
  }
  return null;
}

function rowsOf(payload: unknown, file: string): RawRow[] {
  if (!Array.isArray(payload)) {
    throw new Error(`Файл ${file}: ожидался массив записей`);
  }

  return payload.filter((item): item is RawRow => Boolean(item) && typeof item === 'object');
}

async function fetchJson(file: string, signal?: AbortSignal): Promise<unknown> {
  const response = await fetch(`${DATA_BASE}${file}`, { signal, cache: 'no-cache' });

  if (!response.ok) {
    throw new Error(`Не удалось загрузить ${file} (HTTP ${response.status})`);
  }

  return response.json();
}

export function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

export function normalizeContracts(payload: unknown): DogovorRow[] {
  const rows: DogovorRow[] = [];
  let skipped = 0;

  for (const raw of rowsOf(payload, 'dogovory.json')) {
    const idA = asNumber(raw.idA);
    if (idA === null) {
      skipped++;
      continue;
    }

    rows.push({
      idA,
      idH: asNumber(raw.idH) ?? idA,
      object: asString(raw.object),
      work: asString(raw.work),
      contractor: asString(raw.contractor),
      contract: asString(raw.contract),
      contractUrl: asString(raw.contractUrl),
      date: asString(raw.date),
      cost: asNumber(raw.cost),
      report: asString(raw.report),
      statusWork: asString(raw.statusWork),
      statusA: asString(raw.statusA),
      paid: asNumber(raw.paid),
    });
  }

  if (skipped > 0) {
    console.warn(`[qiurk] dogovory.json: пропущено строк без idA — ${skipped}`);
  }

  return rows;
}

export function normalizeKs2(payload: unknown): Ks2Row[] {
  const rows: Ks2Row[] = [];

  for (const raw of rowsOf(payload, 'ks2.json')) {
    const idA = asNumber(raw.idA);
    if (idA === null) continue;

    rows.push({
      idA,
      idH: asNumber(raw.idH) ?? idA,
      object: asString(raw.object),
      work: asString(raw.work),
      contractor: asString(raw.contractor),
      contract: asString(raw.contract),
      dateBase: asString(raw.dateBase),
      cost: asNumber(raw.cost),
      ksNum: asString(raw.ksNum),
      dateKs: asString(raw.dateKs),
      sumKs: asNumber(raw.sumKs),
      idStatus: asString(raw.idStatus),
      payment: asString(raw.payment),
      linkUrl: asString(raw.linkUrl),
      status: asString(raw.status),
    });
  }

  return rows;
}

export function normalizeUpd(payload: unknown): UpdRow[] {
  const rows: UpdRow[] = [];

  for (const raw of rowsOf(payload, 'upd.json')) {
    const idA = asNumber(raw.idA);
    if (idA === null) continue;

    rows.push({
      idA,
      idH: asNumber(raw.idH) ?? idA,
      object: asString(raw.object),
      work: asString(raw.work),
      contractor: asString(raw.contractor),
      contract: asString(raw.contract),
      dateBase: asString(raw.dateBase),
      cost: asNumber(raw.cost),
      updNum: asString(raw.updNum),
      dateUpd: asString(raw.dateUpd),
      sumUpd: asNumber(raw.sumUpd),
      payment: asString(raw.payment),
      linkUrl: asString(raw.linkUrl),
    });
  }

  return rows;
}

export function normalizeOplaty(payload: unknown): OplataRow[] {
  const rows: OplataRow[] = [];

  for (const raw of rowsOf(payload, 'oplaty.json')) {
    rows.push({
      idA: asNumber(raw.idA),
      idH: asNumber(raw.idH),
      date: asString(raw.date),
      amount: asNumber(raw.amount),
      purpose: asString(raw.purpose),
      status: asString(raw.status),
      contractor: asString(raw.contractor),
      object: asString(raw.object),
    });
  }

  return rows;
}

export function normalizeMeta(payload: unknown): QiurkMeta | null {
  if (!payload || typeof payload !== 'object') return null;

  const raw = payload as RawRow;
  const countsRaw = raw.counts;
  const counts: Record<string, number> = {};

  if (countsRaw && typeof countsRaw === 'object') {
    for (const [key, value] of Object.entries(countsRaw)) {
      const parsed = asNumber(value);
      if (parsed !== null) counts[key] = parsed;
    }
  }

  return {
    exportedAt: asString(raw.exportedAt),
    today: asString(raw.today),
    durationMs: asNumber(raw.durationMs) ?? 0,
    counts,
    issues: Array.isArray(raw.issues) ? raw.issues : [],
  };
}

function isRecord(value: unknown): value is RawRow {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

function isFiniteNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value);
}

function isTuple(value: unknown, length: number): value is number[] {
  return Array.isArray(value) && value.length === length && value.every(isFiniteNumber);
}

function failSummary(message: string): never {
  throw new Error(`summary.json: ${message} — запустите npm run build:summary`);
}

export function normalizeSummary(payload: unknown): QiurkSummary {
  if (!isRecord(payload)) failSummary('ожидался объект');

  const raw = payload as RawRow;
  if (raw.version !== 1) failSummary('неподдерживаемая версия');
  if (!isRecord(raw.contracts)) failSummary('отсутствует объект contracts');
  for (const [id, aggregate] of Object.entries(raw.contracts as RawRow)) {
    if (!isRecord(aggregate) || !isTuple(aggregate.k, 8) || !isTuple(aggregate.u, 2) || !isTuple(aggregate.o, 2)) {
      failSummary(`некорректный агрегат договора ${id}`);
    }
  }
  if (!Array.isArray(raw.ks2Statuses)) failSummary('отсутствует массив ks2Statuses');
  for (const entry of raw.ks2Statuses) {
    if (
      !isRecord(entry) ||
      typeof entry.status !== 'string' ||
      !isFiniteNumber(entry.count) ||
      !isFiniteNumber(entry.sum)
    ) {
      failSummary('некорректная запись ks2Statuses');
    }
  }
  if (!isRecord(raw.monthly)) failSummary('отсутствует объект monthly');
  for (const [key, value] of Object.entries(raw.monthly as RawRow)) {
    if (!isTuple(value, 2)) failSummary(`некорректный месяц monthly.${key}`);
  }
  if (!isRecord(raw.monthlyClosures)) failSummary('отсутствует объект monthlyClosures');
  for (const [key, value] of Object.entries(raw.monthlyClosures as RawRow)) {
    if (!isTuple(value, 2)) failSummary(`некорректный месяц monthlyClosures.${key}`);
  }
  if (!Array.isArray(raw.paymentPurposes)) failSummary('отсутствует массив paymentPurposes');
  for (const entry of raw.paymentPurposes) {
    if (
      !isRecord(entry) ||
      typeof entry.name !== 'string' ||
      !isFiniteNumber(entry.count) ||
      !isFiniteNumber(entry.sum)
    ) {
      failSummary('некорректная запись paymentPurposes');
    }
  }
  if (!isRecord(raw.counts)) failSummary('отсутствует объект counts');

  return raw as unknown as QiurkSummary;
}

export async function fetchSummary(signal?: AbortSignal): Promise<QiurkSummary> {
  return normalizeSummary(await fetchJson('summary.json', signal));
}

export async function fetchContracts(signal?: AbortSignal): Promise<DogovorRow[]> {
  return normalizeContracts(await fetchJson('dogovory.json', signal));
}

export async function fetchMeta(signal?: AbortSignal): Promise<QiurkMeta | null> {
  return normalizeMeta(await fetchJson('meta.json', signal));
}

let ks2Promise: Promise<Ks2Row[]> | null = null;
let updPromise: Promise<UpdRow[]> | null = null;
let oplatyPromise: Promise<OplataRow[]> | null = null;

/** Сбрасывает кэш связанных файлов (например, при явной перезагрузке данных). */
export function clearRelatedCache(): void {
  ks2Promise = null;
  updPromise = null;
  oplatyPromise = null;
}

/** Кэшированная загрузка только оплат. */
export function fetchOplatyCached(): Promise<OplataRow[]> {
  if (!oplatyPromise) {
    oplatyPromise = fetchJson('oplaty.json')
      .then(normalizeOplaty)
      .catch((error: unknown) => {
        oplatyPromise = null;
        throw error;
      });
  }
  return oplatyPromise;
}

/** Кэшированная загрузка только КС2 — для страницы «Закрытия» без ожидания оплат. */
export function fetchKs2Cached(): Promise<Ks2Row[]> {
  if (!ks2Promise) {
    ks2Promise = fetchJson('ks2.json')
      .then(normalizeKs2)
      .catch((error: unknown) => {
        ks2Promise = null;
        throw error;
      });
  }
  return ks2Promise;
}

/** Кэшированная загрузка только УПД — для страницы «Закрытия» без ожидания оплат. */
export function fetchUpdCached(): Promise<UpdRow[]> {
  if (!updPromise) {
    updPromise = fetchJson('upd.json')
      .then(normalizeUpd)
      .catch((error: unknown) => {
        updPromise = null;
        throw error;
      });
  }
  return updPromise;
}

export interface RelatedLoadResult {
  data: RelatedData;
  errors: string[];
}

export const EMPTY_RELATED: RelatedData = { ks2: [], upd: [], oplaty: [] };

export async function loadRelatedData(signal?: AbortSignal): Promise<RelatedLoadResult> {
  void signal;
  const [ks2, upd, oplaty] = await Promise.allSettled([
    fetchKs2Cached(),
    fetchUpdCached(),
    fetchOplatyCached(),
  ]);

  const data: RelatedData = { ...EMPTY_RELATED };
  const errors: string[] = [];

  if (ks2.status === 'fulfilled') data.ks2 = ks2.value;
  else errors.push(errorMessage(ks2.reason));

  if (upd.status === 'fulfilled') data.upd = upd.value;
  else errors.push(errorMessage(upd.reason));

  if (oplaty.status === 'fulfilled') data.oplaty = oplaty.value;
  else errors.push(errorMessage(oplaty.reason));

  return { data, errors };
}

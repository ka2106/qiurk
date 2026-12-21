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

export interface SnapshotInfo {
  date: string;
  exportedAt: string;
  counts: Record<string, number>;
}

export interface SnapshotDataset {
  date: string;
  contracts: DogovorRow[];
  related: RelatedData;
  meta: QiurkMeta | null;
  summary: QiurkSummary;
}

async function fetchJson(file: string, signal?: AbortSignal): Promise<unknown> {
  const response = await fetch(`${DATA_BASE}${file}`, { signal, cache: 'no-cache' });

  if (!response.ok) {
    throw new Error(`Не удалось загрузить ${file} (HTTP ${response.status})`);
  }

  return response.json();
}

async function fetchSnapshotJson(
  file: string,
  snapshotDate: string,
  signal?: AbortSignal,
): Promise<unknown> {
  const url = `${DATA_BASE}snapshots/${encodeURIComponent(snapshotDate)}/${file}.gz`;
  const response = await fetch(url, { signal, cache: 'no-cache' });
  if (!response.ok) {
    throw new Error(`Не удалось загрузить снимок ${snapshotDate}/${file} (HTTP ${response.status})`);
  }
  // Некоторые статические серверы (Vite/nginx и т.п.) отдают .gz с
  // Content-Encoding: gzip и браузер распаковывает файл сам.
  const contentEncoding = response.headers.get('content-encoding') || '';
  if (contentEncoding.toLowerCase().includes('gzip')) {
    return response.json();
  }
  const buffer = await response.arrayBuffer();
  const bytes = new Uint8Array(buffer);
  const isGzip = bytes.length >= 2 && bytes[0] === 0x1f && bytes[1] === 0x8b;
  if (!isGzip) {
    return JSON.parse(new TextDecoder().decode(bytes));
  }
  if (typeof DecompressionStream === 'undefined' || typeof ReadableStream === 'undefined') {
    throw new Error('Браузер не поддерживает чтение сжатых снимков данных');
  }
  const stream = new ReadableStream<Uint8Array>({
    start(controller) {
      controller.enqueue(bytes);
      controller.close();
    },
  });
  const decompressor = new DecompressionStream('gzip') as unknown as ReadableWritablePair<
    Uint8Array,
    Uint8Array
  >;
  const decompressed = stream.pipeThrough(decompressor);
  return JSON.parse(await new Response(decompressed).text());
}

function fetchDataFile(
  file: string,
  snapshotDate: string | null | undefined,
  signal?: AbortSignal,
): Promise<unknown> {
  return snapshotDate ? fetchSnapshotJson(file, snapshotDate, signal) : fetchJson(file, signal);
}

export async function fetchSnapshotIndex(signal?: AbortSignal): Promise<SnapshotInfo[]> {
  try {
    const payload = await fetchJson('snapshots/index.json', signal);
    if (!payload || typeof payload !== 'object') return [];
    const list = (payload as { snapshots?: unknown }).snapshots;
    if (!Array.isArray(list)) return [];
    return list
      .map((item): SnapshotInfo | null => {
        if (!item || typeof item !== 'object') return null;
        const raw = item as RawRow;
        const date = asString(raw.date);
        if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return null;
        const countsRaw = raw.counts && typeof raw.counts === 'object' ? (raw.counts as RawRow) : {};
        const counts: Record<string, number> = {};
        for (const [key, value] of Object.entries(countsRaw)) {
          const parsed = asNumber(value);
          if (parsed !== null) counts[key] = parsed;
        }
        return { date, exportedAt: asString(raw.exportedAt), counts };
      })
      .filter((item): item is SnapshotInfo => item !== null)
      .sort((a, b) => a.date.localeCompare(b.date));
  } catch (error) {
    if (signal?.aborted) throw error;
    return [];
  }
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

export async function fetchSummary(
  signal?: AbortSignal,
  snapshotDate?: string | null,
): Promise<QiurkSummary> {
  return normalizeSummary(await fetchDataFile('summary.json', snapshotDate, signal));
}

export async function fetchContracts(
  signal?: AbortSignal,
  snapshotDate?: string | null,
): Promise<DogovorRow[]> {
  return normalizeContracts(await fetchDataFile('dogovory.json', snapshotDate, signal));
}

export async function fetchMeta(
  signal?: AbortSignal,
  snapshotDate?: string | null,
): Promise<QiurkMeta | null> {
  return normalizeMeta(await fetchDataFile('meta.json', snapshotDate, signal));
}

interface RelatedCacheEntry {
  ks2?: Promise<Ks2Row[]>;
  upd?: Promise<UpdRow[]>;
  oplaty?: Promise<OplataRow[]>;
}

const relatedCaches = new Map<string, RelatedCacheEntry>();

function relatedCacheFor(snapshotDate?: string | null): RelatedCacheEntry {
  const key = snapshotDate ?? 'current';
  const existing = relatedCaches.get(key);
  if (existing) return existing;
  const entry: RelatedCacheEntry = {};
  relatedCaches.set(key, entry);
  return entry;
}

/** Сбрасывает кэш связанных файлов (например, при явной перезагрузке данных). */
export function clearRelatedCache(): void {
  relatedCaches.clear();
}

/** Кэшированная загрузка только оплат. */
export function fetchOplatyCached(snapshotDate?: string | null): Promise<OplataRow[]> {
  const cache = relatedCacheFor(snapshotDate);
  if (!cache.oplaty) {
    cache.oplaty = fetchDataFile('oplaty.json', snapshotDate)
      .then(normalizeOplaty)
      .catch((error: unknown) => {
        cache.oplaty = undefined;
        throw error;
      });
  }
  return cache.oplaty;
}

/** Кэшированная загрузка только КС2 — для страницы «Закрытия» без ожидания оплат. */
export function fetchKs2Cached(snapshotDate?: string | null): Promise<Ks2Row[]> {
  const cache = relatedCacheFor(snapshotDate);
  if (!cache.ks2) {
    cache.ks2 = fetchDataFile('ks2.json', snapshotDate)
      .then(normalizeKs2)
      .catch((error: unknown) => {
        cache.ks2 = undefined;
        throw error;
      });
  }
  return cache.ks2;
}

/** Кэшированная загрузка только УПД — для страницы «Закрытия» без ожидания оплат. */
export function fetchUpdCached(snapshotDate?: string | null): Promise<UpdRow[]> {
  const cache = relatedCacheFor(snapshotDate);
  if (!cache.upd) {
    cache.upd = fetchDataFile('upd.json', snapshotDate)
      .then(normalizeUpd)
      .catch((error: unknown) => {
        cache.upd = undefined;
        throw error;
      });
  }
  return cache.upd;
}

/** Полная загрузка снимка для страницы сравнения дат. */
export async function fetchSnapshotDataset(
  snapshotDate: string,
  signal?: AbortSignal,
): Promise<SnapshotDataset> {
  const [dogovoryRaw, ks2Raw, updRaw, oplatyRaw, metaRaw, summaryRaw] = await Promise.all([
    fetchSnapshotJson('dogovory.json', snapshotDate, signal),
    fetchSnapshotJson('ks2.json', snapshotDate, signal),
    fetchSnapshotJson('upd.json', snapshotDate, signal),
    fetchSnapshotJson('oplaty.json', snapshotDate, signal),
    fetchSnapshotJson('meta.json', snapshotDate, signal),
    fetchSnapshotJson('summary.json', snapshotDate, signal),
  ]);
  return {
    date: snapshotDate,
    contracts: normalizeContracts(dogovoryRaw),
    related: {
      ks2: normalizeKs2(ks2Raw),
      upd: normalizeUpd(updRaw),
      oplaty: normalizeOplaty(oplatyRaw),
    },
    meta: normalizeMeta(metaRaw),
    summary: normalizeSummary(summaryRaw),
  };
}

export interface RelatedLoadResult {
  data: RelatedData;
  errors: string[];
}

export const EMPTY_RELATED: RelatedData = { ks2: [], upd: [], oplaty: [] };

export async function loadRelatedData(
  signal?: AbortSignal,
  snapshotDate?: string | null,
): Promise<RelatedLoadResult> {
  void signal;
  const [ks2, upd, oplaty] = await Promise.allSettled([
    fetchKs2Cached(snapshotDate),
    fetchUpdCached(snapshotDate),
    fetchOplatyCached(snapshotDate),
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

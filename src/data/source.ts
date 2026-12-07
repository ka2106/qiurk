import type {
  DogovorRow,
  GoRow,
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
    });
  }

  return rows;
}

export function normalizeGo(payload: unknown): GoRow[] {
  const rows: GoRow[] = [];

  for (const raw of rowsOf(payload, 'go.json')) {
    const idA = asNumber(raw.idA);
    if (idA === null) continue;

    rows.push({
      idA,
      idH: asNumber(raw.idH),
      report: asString(raw.report),
      reportA: asString(raw.reportA),
      statusWork: asString(raw.statusWork),
      dateReport: asString(raw.dateReport),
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

export function normalizeSummary(payload: unknown): QiurkSummary {
  if (!payload || typeof payload !== 'object') {
    throw new Error('summary.json: ожидался объект');
  }

  const raw = payload as RawRow;
  if (raw.version !== 1) {
    throw new Error('summary.json: неподдерживаемая версия — запустите npm run build:summary');
  }
  if (!raw.contracts || typeof raw.contracts !== 'object') {
    throw new Error('summary.json: отсутствует объект contracts');
  }
  if (!Array.isArray(raw.ks2Statuses)) {
    throw new Error('summary.json: отсутствует массив ks2Statuses');
  }
  if (!raw.monthly || typeof raw.monthly !== 'object') {
    throw new Error('summary.json: отсутствует объект monthly');
  }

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

export interface RelatedLoadResult {
  data: RelatedData;
  errors: string[];
}

export const EMPTY_RELATED: RelatedData = { ks2: [], upd: [], go: [], oplaty: [] };

export async function loadRelatedData(signal?: AbortSignal): Promise<RelatedLoadResult> {
  const [ks2, upd, go, oplaty] = await Promise.allSettled([
    fetchJson('ks2.json', signal).then(normalizeKs2),
    fetchJson('upd.json', signal).then(normalizeUpd),
    fetchJson('go.json', signal).then(normalizeGo),
    fetchJson('oplaty.json', signal).then(normalizeOplaty),
  ]);

  const data: RelatedData = { ...EMPTY_RELATED };
  const errors: string[] = [];

  if (ks2.status === 'fulfilled') data.ks2 = ks2.value;
  else errors.push(errorMessage(ks2.reason));

  if (upd.status === 'fulfilled') data.upd = upd.value;
  else errors.push(errorMessage(upd.reason));

  if (go.status === 'fulfilled') data.go = go.value;
  else errors.push(errorMessage(go.reason));

  if (oplaty.status === 'fulfilled') data.oplaty = oplaty.value;
  else errors.push(errorMessage(oplaty.reason));

  return { data, errors };
}

export const KS2_STATUS = {
  paid: 'Оплачено',
  awaitingKs: 'Ожидаем КС',
  termination: 'Расторжение',
};

export function normalizeStatus(value) {
  return String(value ?? '').trim().toLowerCase();
}

export function classifyKs2Status(status) {
  const normalized = normalizeStatus(status);
  if (normalized === normalizeStatus(KS2_STATUS.paid)) return 'paid';
  if (normalized === normalizeStatus(KS2_STATUS.awaitingKs)) return 'awaiting';
  if (normalized === normalizeStatus(KS2_STATUS.termination)) return 'termination';
  return 'work';
}

export function monthKey(value, maxYear = new Date().getFullYear() + 1) {
  const match = /^(\d{4})-(\d{2})/.exec(String(value ?? ''));
  if (!match) return null;

  const year = Number(match[1]);
  const month = Number(match[2]);
  return year >= 2020 && year <= maxYear && month >= 1 && month <= 12
    ? `${match[1]}-${match[2]}`
    : null;
}

export function monthRange(start, end, maxMonths = 180) {
  let [year, month] = start.split('-').map(Number);
  const [endYear, endMonth] = end.split('-').map(Number);
  const result = [];

  while ((year < endYear || (year === endYear && month <= endMonth)) && result.length < maxMonths) {
    result.push(`${year}-${String(month).padStart(2, '0')}`);
    month++;
    if (month > 12) {
      month = 1;
      year++;
    }
  }

  return result;
}

export function aggregatePaymentPurposes(activeIds, rows) {
  const map = new Map();
  for (const row of rows) {
    if (row.idA === null || row.idA === undefined || !activeIds.has(row.idA)) continue;
    const name = String(row.purpose ?? '').trim() || 'Без назначения';
    const entry = map.get(name) ?? { name, count: 0, sum: 0 };
    entry.count += 1;
    entry.sum += typeof row.amount === 'number' && Number.isFinite(row.amount) ? row.amount : 0;
    map.set(name, entry);
  }
  return [...map.values()].sort((a, b) => b.sum - a.sum || a.name.localeCompare(b.name, 'ru'));
}

export function groupPaymentPurposes(entries) {
  const buckets = new Map(
    ['Авансы', 'УПД', 'Акты', 'КС', 'Прочие'].map((name) => [name, { name, count: 0, sum: 0 }]),
  );

  for (const entry of entries) {
    const normalized = entry.name.trim().toLowerCase();
    let category = 'Прочие';
    if (normalized.startsWith('аванс')) category = 'Авансы';
    else if (normalized.includes('упд')) category = 'УПД';
    else if (normalized.startsWith('акт')) category = 'Акты';
    else if (normalized === 'кс' || normalized.startsWith('кс ')) category = 'КС';
    const bucket = buckets.get(category);
    if (bucket) {
      bucket.count += entry.count;
      bucket.sum += entry.sum;
    }
  }

  return ['Авансы', 'УПД', 'Акты', 'КС', 'Прочие']
    .map((name) => buckets.get(name))
    .filter((entry) => entry.count > 0);
}

function asNumber(value) {
  return typeof value === 'number' && Number.isFinite(value) ? value : null;
}

function hasCost(row) {
  const cost = asNumber(row.cost);
  return cost !== null && cost > 0;
}

function emptyAggregate() {
  return {
    k: [0, 0, 0, 0, 0, 0, 0, 0],
    u: [0, 0],
    o: [0, 0],
  };
}

/**
 * Строит компактный summary.json. Используется и в браузерных селекторах, и в Node-скрипте,
 * чтобы правила расчётов не расходились между сборкой и клиентом.
 */
export function buildSummary({ contracts, ks2, upd, oplaty, meta = null }) {
  const pricedContracts = contracts.filter(hasCost);
  const activeIds = new Set(
    pricedContracts
      .filter((row) => normalizeStatus(row.statusA) === 'законтрактован')
      .map((row) => asNumber(row.idA))
      .filter((idA) => idA !== null),
  );
  const pricedIds = new Set(
    pricedContracts.map((row) => asNumber(row.idA)).filter((idA) => idA !== null),
  );

  const aggregates = new Map();
  function aggregateFor(idA) {
    let aggregate = aggregates.get(idA);
    if (!aggregate) {
      aggregate = emptyAggregate();
      aggregates.set(idA, aggregate);
    }
    return aggregate;
  }

  for (const row of ks2) {
    const idA = asNumber(row.idA);
    if (idA === null || !pricedIds.has(idA)) continue;

    const aggregate = aggregateFor(idA);
    const sum = asNumber(row.sumKs) ?? 0;
    aggregate.k[0]++;
    aggregate.k[1] += sum;

    const bucket = classifyKs2Status(row.status);
    if (bucket === 'paid') {
      aggregate.k[2]++;
      aggregate.k[3] += sum;
    } else if (bucket === 'awaiting') {
      aggregate.k[6]++;
    } else if (bucket === 'termination') {
      aggregate.k[7]++;
    } else {
      aggregate.k[4]++;
      aggregate.k[5] += sum;
    }
  }

  for (const row of upd) {
    const idA = asNumber(row.idA);
    if (idA === null || !pricedIds.has(idA)) continue;
    const aggregate = aggregateFor(idA);
    aggregate.u[0]++;
    aggregate.u[1] += asNumber(row.sumUpd) ?? 0;
  }

  for (const row of oplaty) {
    const idA = asNumber(row.idA);
    if (idA === null || !pricedIds.has(idA)) continue;
    const aggregate = aggregateFor(idA);
    aggregate.o[0]++;
    aggregate.o[1] += asNumber(row.amount) ?? 0;
  }

  const contractsOut = {};
  for (const [idA, aggregate] of [...aggregates.entries()].sort(([a], [b]) => a - b)) {
    contractsOut[String(idA)] = aggregate;
  }

  const statusGroups = new Map();
  for (const row of ks2) {
    const idA = asNumber(row.idA);
    if (idA === null || !activeIds.has(idA)) continue;

    const raw = String(row.status ?? '').trim();
    const key = normalizeStatus(raw) || 'без статуса';
    const group = statusGroups.get(key) ?? { status: raw || 'Без статуса', count: 0, sum: 0 };
    group.count++;
    group.sum += asNumber(row.sumKs) ?? 0;
    statusGroups.set(key, group);
  }
  const ks2Statuses = [...statusGroups.values()].sort(
    (a, b) => b.count - a.count || a.status.localeCompare(b.status, 'ru'),
  );

  const monthlyMap = new Map();
  for (const row of oplaty) {
    const idA = asNumber(row.idA);
    if (idA === null || !activeIds.has(idA)) continue;
    const key = monthKey(row.date);
    if (!key) continue;
    const bucket = monthlyMap.get(key) ?? [0, 0];
    bucket[0] += asNumber(row.amount) ?? 0;
    bucket[1]++;
    monthlyMap.set(key, bucket);
  }
  const monthly = {};
  for (const key of [...monthlyMap.keys()].sort()) monthly[key] = monthlyMap.get(key);

  const monthlyClosureMap = new Map();
  for (const row of ks2) {
    const idA = asNumber(row.idA);
    if (idA === null || !activeIds.has(idA)) continue;
    const key = monthKey(row.dateKs);
    if (!key) continue;
    const bucket = monthlyClosureMap.get(key) ?? [0, 0];
    bucket[0] += asNumber(row.sumKs) ?? 0;
    monthlyClosureMap.set(key, bucket);
  }
  for (const row of upd) {
    const idA = asNumber(row.idA);
    if (idA === null || !activeIds.has(idA)) continue;
    const key = monthKey(row.dateUpd);
    if (!key) continue;
    const bucket = monthlyClosureMap.get(key) ?? [0, 0];
    bucket[1] += asNumber(row.sumUpd) ?? 0;
    monthlyClosureMap.set(key, bucket);
  }
  const monthlyClosures = {};
  for (const key of [...monthlyClosureMap.keys()].sort()) {
    monthlyClosures[key] = monthlyClosureMap.get(key);
  }

  const purposeMap = new Map();
  for (const row of oplaty) {
    const idA = asNumber(row.idA);
    if (idA === null || !activeIds.has(idA)) continue;
    const rawName = String(row.purpose ?? '').trim() || 'Без назначения';
    const entry = purposeMap.get(rawName) ?? { name: rawName, count: 0, sum: 0 };
    entry.count++;
    entry.sum += asNumber(row.amount) ?? 0;
    purposeMap.set(rawName, entry);
  }
  const paymentPurposes = [...purposeMap.values()].sort(
    (a, b) => b.sum - a.sum || a.name.localeCompare(b.name, 'ru'),
  );

  return {
    version: 1,
    sourceExportedAt: typeof meta?.exportedAt === 'string' ? meta.exportedAt : '',
    counts: {
      'dogovory.json': contracts.length,
      'ks2.json': ks2.length,
      'upd.json': upd.length,
      'oplaty.json': oplaty.length,
    },
    contracts: contractsOut,
    ks2Statuses,
    monthly,
    monthlyClosures,
    paymentPurposes,
  };
}

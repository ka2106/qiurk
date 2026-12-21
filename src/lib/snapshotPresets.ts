export type SnapshotPreset = 'week' | 'month';

function parseIsoDate(value: string): Date {
  return new Date(`${value}T00:00:00`);
}

export function resolvePresetSnapshotDate(
  dates: readonly string[],
  latestDate: string,
  preset: SnapshotPreset,
): string | null {
  if (!latestDate || dates.length < 2) return null;
  const target = parseIsoDate(latestDate);
  if (preset === 'week') target.setDate(target.getDate() - 7);
  else target.setMonth(target.getMonth() - 1);

  let best: string | null = null;
  let bestDiff = Number.POSITIVE_INFINITY;
  for (const date of dates) {
    if (date === latestDate) continue;
    const diff = Math.abs(parseIsoDate(date).getTime() - target.getTime());
    if (diff < bestDiff) {
      best = date;
      bestDiff = diff;
    }
  }
  return best;
}

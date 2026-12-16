const CIS_OBJECTS = new Set(['минск', 'астана', 'алма-аты', 'алматы']);

export const CIS_OBJECTS_LABEL = 'Минск, Астана, Алма-Аты';

export function isCisObject(object: string | null | undefined): boolean {
  return CIS_OBJECTS.has(String(object ?? '').trim().toLowerCase());
}

export function excludeCisObjects<T extends { object: string }>(rows: T[]): T[] {
  return rows.filter((row) => !isCisObject(row.object));
}

export type StatusGroup = 'all' | 'active' | 're-signed' | 'terminated' | 'other';

export type FilterStatusGroup = Exclude<StatusGroup, 'all' | 're-signed'>;

export type Tone = 'neutral' | 'accent' | 'success' | 'warning' | 'danger' | 'info';

export const STATUS_GROUPS: ReadonlyArray<{ value: FilterStatusGroup; label: string }> = [
  { value: 'active', label: 'Законтрактованные' },
  { value: 'terminated', label: 'Расторгнутые' },
  { value: 'other', label: 'Прочие' },
];

export const STATUS_FILTER_LABELS: Record<StatusGroup, string> = {
  all: 'Все',
  active: 'Законтрактованные',
  're-signed': 'Переподписан',
  terminated: 'Расторгнутые',
  other: 'Прочие',
};

export const EMPTY_STATUS_LABEL = 'Без статуса';

/** Канонические статусы КС2, которые участвуют в KPI. */
export const KS2_STATUS = {
  paid: 'Оплачено',
  awaitingKs: 'Ожидаем КС',
  termination: 'Расторжение',
} as const;

export function normalizeStatus(value: string | null | undefined): string {
  return (value ?? '').trim().toLowerCase();
}

/** Ключ для группировки статусов без учёта регистра и лишних пробелов. */
export function statusKey(value: string | null | undefined): string {
  return normalizeStatus(value) || normalizeStatus(EMPTY_STATUS_LABEL);
}

export function statusGroupOf(value: string | null | undefined): Exclude<StatusGroup, 'all'> {
  const status = normalizeStatus(value);

  if (status === 'законтрактован') return 'active';
  if (status === 'переподписан') return 're-signed';
  if (status.includes('расторг') || status.includes('расторж') || status.includes('отмен'))
    return 'terminated';
  return 'other';
}

export function statusTone(value: string | null | undefined): Tone {
  const status = normalizeStatus(value);

  if (!status) return 'neutral';
  if (status === '-') return 'neutral';
  if (status.includes('расторг') || status.includes('расторж') || status.includes('отмен'))
    return 'danger';
  if (status.includes('приостановлен')) return 'warning';
  if (status === 'законтрактован') return 'success';
  if (status === 'переподписан') return 'info';
  if (status.includes('оплачен')) return 'success';
  if (status.includes('ожидаем')) return 'warning';

  return 'accent';
}

export function statusLabel(value: string | null | undefined): string {
  const status = (value ?? '').trim();

  return status || EMPTY_STATUS_LABEL;
}

export function parseStatusGroup(value: string | null): StatusGroup {
  if (
    value === 'all' ||
    value === 'active' ||
    value === 're-signed' ||
    value === 'terminated' ||
    value === 'other'
  ) {
    return value;
  }

  return 'active';
}

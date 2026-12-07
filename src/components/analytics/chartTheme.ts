export const CHART_COLORS = [
  'var(--c-accent)',
  'var(--c-success)',
  'var(--c-warning)',
  'var(--c-danger)',
  'var(--c-info)',
  '#8b5cf6',
  '#14b8a6',
  '#f97316',
  '#64748b',
];

export const tooltipStyle = {
  background: 'var(--c-surface)',
  border: '1px solid var(--c-line)',
  borderRadius: 12,
  color: 'var(--c-ink)',
  fontSize: 12,
  boxShadow: 'var(--shadow-card)',
} as const;

export const axisTick = { fontSize: 11, fill: 'var(--c-muted)' } as const;

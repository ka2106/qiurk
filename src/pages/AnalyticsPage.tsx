import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router';
import {
  Banknote,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  CircleDollarSign,
  ClipboardList,
  Clock,
  FileCheck2,
  FileText,
  GitCompareArrows,
  Hourglass,
  PieChart,
  RefreshCw,
  Wallet,
  X,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import {
  fetchContracts,
  fetchSnapshotDataset,
  fetchSummary,
  type SnapshotDataset,
} from '../data/source';
import { usePageTitle } from '../hooks/usePageTitle';
import { useQiurkData } from '../hooks/useQiurkData';
import { cn } from '../lib/cn';
import { excludeCisObjects } from '../lib/cis';
import { excludeCisFromSnapshotDataset } from '../lib/snapshotCis';
import {
  formatMoney,
  formatMoneyCompact,
  formatNumber,
  formatPercent,
  formatSnapshotDate,
} from '../lib/format';
import {
  buildSnapshotComparison,
  formatCompareMetric,
  formatDelta,
  type CompareMetric,
  type DatasetDiff,
  type DiffItem,
} from '../lib/snapshotCompare';
import { defaultExportName, type ExportMeta, type ExportSheet } from '../lib/excel';
import {
  buildContractAmountAnomalies,
  buildPaymentStructureComparison,
} from '../lib/snapshotInsights';
import {
  buildTopEntityChanges,
  type CompareEntityMetric,
  type TopEntitySortMode,
} from '../lib/snapshotTopEntities';
import {
  CompareStatCard,
  type CompareTileDelta,
  type CompareTileTone,
} from '../components/analytics/CompareStatCard';
import {
  CompareAnomaliesCard,
  ComparePaymentStructureCard,
} from '../components/analytics/CompareInsights';
import { CompareTopEntitiesTable } from '../components/analytics/CompareTopEntities';
import { SnapshotTrendCard } from '../components/analytics/SnapshotTrendCard';
import { PageHeader } from '../components/layout/PageHeader';
import { Button } from '../components/ui/Button';
import { Card, CardDescription, CardHeader, CardTitle } from '../components/ui/Card';
import { DatePicker } from '../components/ui/DatePicker';
import { EmptyState, ErrorNotice, Skeleton } from '../components/ui/Feedback';
import { tableCellClass, tableHeadCellClass } from '../components/ui/tableStyles';
import { ExportActions } from '../components/ui/ExportActions';
import type { Ks2StatusChange } from '../lib/snapshotCompare';
import { resolvePresetSnapshotDate } from '../lib/snapshotPresets';
import { buildSnapshotTrendPoint, type SnapshotTrendPoint } from '../lib/snapshotTrend';
import type { DogovorRow, QiurkSummary } from '../types/qiurk';

const MAX_ITEMS = 150;

interface TrendSource {
  date: string;
  label: string;
  contracts: DogovorRow[];
  summary: QiurkSummary;
}

function signedCount(value: number): string {
  const sign = value > 0 ? '+' : value < 0 ? '−' : '';
  return `${sign}${formatNumber(Math.abs(value))}`;
}

function signedMoney(value: number): string {
  const sign = value > 0 ? '+' : value < 0 ? '−' : '';
  return `${sign}${formatMoney(Math.abs(value))}`;
}

function deltaTone(value: number): string {
  if (value > 0) return 'text-success';
  if (value < 0) return 'text-danger';
  return 'text-muted';
}

function getMetric(metrics: readonly CompareMetric[], key: string): CompareMetric {
  return (
    metrics.find((metric) => metric.key === key) ?? {
      key,
      label: key,
      format: 'number',
      base: 0,
      compare: 0,
      delta: 0,
    }
  );
}

function formatMetricCompact(metric: CompareMetric, value: number): string {
  if (metric.format === 'money') return formatMoneyCompact(value);
  if (metric.format === 'percent') return formatPercent(value);
  return formatNumber(value);
}

interface CompareTileConfig {
  key: string;
  label: string;
  metric: CompareMetric;
  icon: LucideIcon;
  tone: CompareTileTone;
  deltas: readonly CompareTileDelta[];
}

function CompareTiles({
  items,
  columnsClassName,
  comparisonEnabled,
}: {
  items: readonly CompareTileConfig[];
  columnsClassName: string;
  comparisonEnabled: boolean;
}) {
  return (
    <div className={cn('grid gap-2.5 sm:gap-3', columnsClassName)}>
      {items.map((tile) => (
        <CompareStatCard
          key={tile.key}
          label={tile.label}
          value={formatMetricCompact(tile.metric, tile.metric.compare)}
          valueTitle={formatCompareMetric(tile.metric, tile.metric.compare)}
          deltas={comparisonEnabled ? tile.deltas : []}
          icon={tile.icon}
          tone={tile.tone}
        />
      ))}
    </div>
  );
}

function Ks2MetricTile({
  label,
  count,
  money,
  tone,
  hint,
}: {
  label: string;
  count: number;
  money?: number;
  tone?: string;
  hint?: string;
}) {
  return (
    <div className="rounded-xl border border-line bg-surface-2/30 p-3">
      <p className="text-meta uppercase tracking-label text-muted">{label}</p>
      <p className={cn('mt-1 text-title font-semibold tabular-nums text-ink', tone)}>
        {signedCount(count)} шт.
      </p>
      {money !== undefined ? (
        <p className={cn('mt-0.5 text-meta tabular-nums text-muted', tone)}>
          {signedMoney(money)}
        </p>
      ) : null}
      {hint ? <p className="mt-0.5 text-meta text-muted">{hint}</p> : null}
    </div>
  );
}

function DiffList({
  title,
  tone,
  items,
  onOpen,
}: {
  title: string;
  tone: 'success' | 'danger' | 'warning';
  items: readonly DiffItem[];
  onOpen?: (item: DiffItem) => void;
}) {
  if (items.length === 0) return null;
  const visible = items.slice(0, MAX_ITEMS);
  const toneClass =
    tone === 'success'
      ? 'text-success'
      : tone === 'danger'
        ? 'text-danger'
        : 'text-warning';
  return (
    <div className="min-w-0">
      <p className={cn('mb-1.5 text-meta font-semibold uppercase tracking-label', toneClass)}>
        {title} · {formatNumber(items.length)}
      </p>
      <div className="max-h-[320px] overflow-auto rounded-xl border border-line">
        <ul className="divide-y divide-line/60">
          {visible.map((item) => {
            const content = (
              <>
                <p className="font-medium text-ink">{item.title}</p>
                {item.detail ? (
                  <p className="mt-0.5 text-meta text-muted">{item.detail}</p>
                ) : null}
                {item.before ? (
                  <p className="mt-1 text-meta text-muted">Было: {item.before}</p>
                ) : null}
                {item.after ? (
                  <p className="mt-0.5 text-meta text-ink-soft">Стало: {item.after}</p>
                ) : null}
              </>
            );
            const clickable = Boolean(onOpen && item.idA !== null && item.idA !== undefined);
            return (
              <li key={item.key} className="text-xs">
                {clickable ? (
                  <button
                    type="button"
                    onClick={() => onOpen?.(item)}
                    title="Открыть карточку договора"
                    className="block w-full px-3 py-2 text-left transition-colors hover:bg-surface-2/60"
                  >
                    {content}
                  </button>
                ) : (
                  <div className="px-3 py-2">{content}</div>
                )}
              </li>
            );
          })}
        </ul>
      </div>
      {items.length > MAX_ITEMS ? (
        <p className="mt-1 text-meta text-muted">
          Показаны первые {MAX_ITEMS} из {formatNumber(items.length)}
        </p>
      ) : null}
    </div>
  );
}

function DiffSection({
  title,
  diff,
  baseDate,
  compareDate,
  latestDate,
  onOpen,
}: {
  title: string;
  diff: DatasetDiff;
  baseDate: string;
  compareDate: string;
  latestDate: string;
  onOpen?: (item: DiffItem) => void;
}) {
  const [open, setOpen] = useState(false);
  const total = diff.added.length + diff.removed.length + diff.changed.length;
  return (
    <Card>
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        aria-expanded={open}
        className="flex w-full flex-wrap items-start justify-between gap-3 px-4 py-3.5 text-left transition-colors hover:bg-surface-2/40 sm:px-5 sm:py-4"
      >
        <span className="flex min-w-0 items-start gap-2">
          <span className="mt-0.5 text-muted">
            {open ? <ChevronDown size={16} /> : <ChevronRight size={16} />}
          </span>
          <span className="min-w-0">
            <span className="block text-title font-semibold text-ink">{title}</span>
            <span className="mt-0.5 block text-xs text-muted">
              {formatSnapshotDate(baseDate, latestDate)} →{' '}
              {formatSnapshotDate(compareDate, latestDate)}
            </span>
          </span>
        </span>
        <span className="flex flex-wrap items-center gap-2 text-meta">
          <span className="rounded-full bg-success-soft px-2.5 py-1 font-medium text-success">
            + {formatNumber(diff.added.length)}
          </span>
          <span className="rounded-full bg-danger-soft px-2.5 py-1 font-medium text-danger">
            − {formatNumber(diff.removed.length)}
          </span>
          <span className="rounded-full bg-warning-soft px-2.5 py-1 font-medium text-warning">
            ~ {formatNumber(diff.changed.length)}
          </span>
        </span>
      </button>
      {open ? (
        total === 0 ? (
          <p className="border-t border-line/70 px-4 py-5 text-xs text-muted sm:px-5">
            Изменений нет
          </p>
        ) : (
          <div className="grid grid-cols-1 gap-4 border-t border-line/70 p-4 xl:grid-cols-3 sm:p-5">
            <DiffList title="Добавлено" tone="success" items={diff.added} onOpen={onOpen} />
            <DiffList title="Удалено" tone="danger" items={diff.removed} onOpen={onOpen} />
            <DiffList title="Изменено" tone="warning" items={diff.changed} onOpen={onOpen} />
          </div>
        )
      ) : null}
    </Card>
  );
}

const ENTITY_METRIC_LABELS: Record<CompareEntityMetric, string> = {
  cost: 'Сумма',
  paid: 'Оплачено',
  closed: 'Закрыто',
  remainder: 'Дебиторка',
};

const ENTITY_MODE_LABELS: Record<TopEntitySortMode, string> = {
  top: 'Топ',
  growth: 'Рост',
  drop: 'Падение',
};

function buildDiffExportSheet(name: string, diff: DatasetDiff): ExportSheet {
  const rows = [
    ...diff.added.map((item) => ['Добавлено', item.title, item.detail, '', item.after ?? '']),
    ...diff.removed.map((item) => ['Удалено', item.title, item.detail, item.before ?? '', '']),
    ...diff.changed.map((item) => [
      'Изменено',
      item.title,
      item.detail,
      item.before ?? '',
      item.after ?? '',
    ]),
  ];
  return {
    name,
    countLabel: 'Записей',
    columns: [
      { header: 'Тип' },
      { header: 'Объект / документ' },
      { header: 'Детали' },
      { header: 'Было' },
      { header: 'Стало' },
    ],
    rows,
  };
}

export function AnalyticsPage() {
  usePageTitle('Аналитика');
  const { snapshots, excludeCis } = useQiurkData();
  const navigate = useNavigate();
  const dates = useMemo(() => snapshots.map((item) => item.date), [snapshots]);
  const latestDate = dates[dates.length - 1] ?? '';
  const dateLabel = (date: string) => formatSnapshotDate(date, latestDate);
  const returnToAnalytics = {
    to: '/analytics',
    label: 'В аналитику',
    title: 'Вернуться в аналитику',
  };
  const [compareEnabled, setCompareEnabled] = useState(true);
  const [compareDate, setCompareDate] = useState('');
  const [baseDataRaw, setBaseDataRaw] = useState<SnapshotDataset | null>(null);
  const [compareDataRaw, setCompareDataRaw] = useState<SnapshotDataset | null>(null);
  const [state, setState] = useState<'idle' | 'loading' | 'ready' | 'error'>('idle');
  const [error, setError] = useState<string | null>(null);
  const [loadToken, setLoadToken] = useState(0);
  const [trendSources, setTrendSources] = useState<TrendSource[]>([]);
  const [trendLoading, setTrendLoading] = useState(false);
  const [trendError, setTrendError] = useState<string | null>(null);
  const [trendRetryToken, setTrendRetryToken] = useState(0);
  const [contractorMetric, setContractorMetric] = useState<CompareEntityMetric>('cost');
  const [contractorMode, setContractorMode] = useState<TopEntitySortMode>('top');
  const [objectMetric, setObjectMetric] = useState<CompareEntityMetric>('cost');
  const [objectMode, setObjectMode] = useState<TopEntitySortMode>('top');
  const [transitionFilter, setTransitionFilter] = useState<string | null>(null);
  const [transitionsOpen, setTransitionsOpen] = useState(false);
  const [ks2ChangesOpen, setKs2ChangesOpen] = useState(false);

  const previousSnapshotDate = dates.length > 1 ? dates[dates.length - 2] : '';
  const effectiveCompareDate = compareEnabled
    ? compareDate && dates.includes(compareDate) && compareDate !== latestDate
      ? compareDate
      : previousSnapshotDate
    : '';
  const compareMode = Boolean(effectiveCompareDate);
  const weekPresetDate = resolvePresetSnapshotDate(dates, latestDate, 'week');
  const monthPresetDate = resolvePresetSnapshotDate(dates, latestDate, 'month');

  useEffect(() => {
    if (!latestDate) return;
    const controller = new AbortController();
    async function load() {
      setState('loading');
      setError(null);
      setBaseDataRaw(null);
      setCompareDataRaw(null);
      try {
        const compare = await fetchSnapshotDataset(latestDate, controller.signal);
        const base = effectiveCompareDate
          ? await fetchSnapshotDataset(effectiveCompareDate, controller.signal)
          : null;
        if (controller.signal.aborted) return;
        setBaseDataRaw(base);
        setCompareDataRaw(compare);
        setState('ready');
      } catch (loadError) {
        if (controller.signal.aborted) return;
        setError(loadError instanceof Error ? loadError.message : String(loadError));
        setState('error');
      }
    }
    void load();
    return () => controller.abort();
  }, [latestDate, effectiveCompareDate, loadToken]);

  useEffect(() => {
    const controller = new AbortController();
    let active = true;
    async function loadTrend() {
      setTrendLoading(true);
      setTrendError(null);
      try {
        if (dates.length === 0) {
          if (active) setTrendSources([]);
          return;
        }
        const lastDate = dates[dates.length - 1] ?? '';
        const points = await Promise.all(
          dates.map(async (date) => {
            const [contracts, summary] = await Promise.all([
              fetchContracts(controller.signal, date),
              fetchSummary(controller.signal, date),
            ]);
            return {
              date,
              label: formatSnapshotDate(date, lastDate),
              contracts,
              summary,
            };
          }),
        );
        if (!active) return;
        points.sort((a, b) => a.date.localeCompare(b.date));
        setTrendSources(points);
      } catch (loadError) {
        if (!active) return;
        setTrendError(loadError instanceof Error ? loadError.message : String(loadError));
      } finally {
        if (active) setTrendLoading(false);
      }
    }
    void loadTrend();
    return () => {
      active = false;
      controller.abort();
    };
  }, [dates, trendRetryToken]);

  const baseData = useMemo(
    () => (baseDataRaw && excludeCis ? excludeCisFromSnapshotDataset(baseDataRaw) : baseDataRaw),
    [baseDataRaw, excludeCis],
  );
  const compareData = useMemo(
    () =>
      compareDataRaw && excludeCis
        ? excludeCisFromSnapshotDataset(compareDataRaw)
        : compareDataRaw,
    [compareDataRaw, excludeCis],
  );
  const trendPoints = useMemo<SnapshotTrendPoint[]>(
    () =>
      trendSources.map((source) => ({
        ...buildSnapshotTrendPoint(
          source.date,
          excludeCis ? excludeCisObjects(source.contracts) : source.contracts,
          source.summary,
        ),
        label: source.label,
      })),
    [trendSources, excludeCis],
  );

  const comparison = useMemo(() => {
    if (!compareData) return null;
    if (compareMode && baseData) return buildSnapshotComparison(baseData, compareData);
    return buildSnapshotComparison(compareData, compareData);
  }, [baseData, compareData, compareMode]);

  const topContractors = useMemo(() => {
    if (!compareData) return [];
    if (compareMode && baseData) {
      return buildTopEntityChanges(
        baseData,
        compareData,
        'contractor',
        contractorMetric,
        contractorMode,
      );
    }
    return buildTopEntityChanges(compareData, compareData, 'contractor', contractorMetric, 'top');
  }, [baseData, compareData, compareMode, contractorMetric, contractorMode]);
  const topObjects = useMemo(() => {
    if (!compareData) return [];
    if (compareMode && baseData) {
      return buildTopEntityChanges(baseData, compareData, 'object', objectMetric, objectMode);
    }
    return buildTopEntityChanges(compareData, compareData, 'object', objectMetric, 'top');
  }, [baseData, compareData, compareMode, objectMetric, objectMode]);

  const paymentStructure = useMemo(() => {
    if (!compareData) return null;
    return buildPaymentStructureComparison(
      compareMode && baseData ? baseData : compareData,
      compareData,
    );
  }, [baseData, compareData, compareMode]);
  const anomalies = useMemo(
    () =>
      compareMode && baseData && compareData
        ? buildContractAmountAnomalies(baseData, compareData)
        : [],
    [baseData, compareData, compareMode],
  );

  const activeTransition = useMemo(() => {
    if (!comparison || !transitionFilter) return null;
    return (
      comparison.ks2Transitions.find(
        (item) => `${item.from}|${item.to}` === transitionFilter,
      ) ?? null
    );
  }, [comparison, transitionFilter]);
  const visibleKs2StatusDeltas = useMemo(() => {
    if (!comparison) return [];
    if (!activeTransition) return comparison.ks2StatusDeltas;
    return comparison.ks2StatusDeltas.filter(
      (item) =>
        item.status === activeTransition.from || item.status === activeTransition.to,
    );
  }, [comparison, activeTransition]);
  const visibleKs2StatusChanges = useMemo<Ks2StatusChange[]>(() => {
    if (!comparison) return [];
    if (!activeTransition) return comparison.ks2StatusChanges;
    return comparison.ks2StatusChanges.filter(
      (item) => item.from === activeTransition.from && item.to === activeTransition.to,
    );
  }, [comparison, activeTransition]);

  function openContractCard(target: { idA?: number | null; idH?: number | null }) {
    if (target.idA === null || target.idA === undefined) return;
    const params = new URLSearchParams();
    params.set('contract', String(target.idA));
    if (target.idH !== null && target.idH !== undefined) params.set('row', String(target.idH));
    navigate(`/contracts?${params.toString()}`, {
      state: { cardDepth: 2, returnToCard: returnToAnalytics },
    });
  }

  function openEntityCard(kind: 'contractor' | 'object', name: string) {
    const param = kind === 'object' ? 'objectCard' : 'contractorCard';
    navigate(`/entities?${param}=${encodeURIComponent(name)}`, {
      state: { cardDepth: 2, returnToCard: returnToAnalytics },
    });
  }

  function openClosingsStatus(status: string) {
    navigate(`/closings?kind=ks2&status=${encodeURIComponent(status)}`, {
      state: { returnToCard: returnToAnalytics },
    });
  }

  function resetComparisonFilters() {
    setTransitionFilter(null);
    setTransitionsOpen(false);
    setKs2ChangesOpen(false);
  }

  function toggleCompareMode() {
    resetComparisonFilters();
    if (compareMode) {
      setCompareEnabled(false);
      setCompareDate('');
      return;
    }
    setCompareEnabled(true);
  }

  function changeCompareDate(value: string) {
    setCompareEnabled(true);
    setCompareDate(value);
    resetComparisonFilters();
  }

  function applyPreset(preset: 'week' | 'month') {
    const date = preset === 'week' ? weekPresetDate : monthPresetDate;
    if (!date) return;
    setCompareEnabled(true);
    setCompareDate(date);
    resetComparisonFilters();
  }

  const metrics = comparison?.metrics ?? [];
  const metric = (key: string) => getMetric(metrics, key);
  const totalDocsMetric: CompareMetric = {
    key: 'documents',
    label: 'Документов',
    format: 'number',
    base: metric('ks2Count').base + metric('updCount').base,
    compare: metric('ks2Count').compare + metric('updCount').compare,
    delta: metric('ks2Count').delta + metric('updCount').delta,
  };
  const remainderMetric = metric('remainder');

  const contractTiles: CompareTileConfig[] = [
    {
      key: 'contracts',
      label: 'Договоров',
      metric: metric('contracts'),
      icon: FileText,
      tone: 'neutral',
      deltas: [{ value: metric('contracts').delta, format: 'number', suffix: ' шт.' }],
    },
    {
      key: 'cost',
      label: 'Сумма договоров',
      metric: metric('cost'),
      icon: Wallet,
      tone: 'accent',
      deltas: [{ value: metric('cost').delta, format: 'money' }],
    },
    {
      key: 'paid',
      label: 'Оплачено',
      metric: metric('paid'),
      icon: Banknote,
      tone: 'accent',
      deltas: [{ value: metric('paid').delta, format: 'money' }],
    },
    {
      key: 'closed',
      label: 'Закрыто',
      metric: metric('closed'),
      icon: PieChart,
      tone: 'neutral',
      deltas: [{ value: metric('closed').delta, format: 'money' }],
    },
    {
      key: 'remainder',
      label: 'Дебиторка',
      metric: remainderMetric,
      icon: CircleDollarSign,
      tone: remainderMetric.compare < 0 ? 'danger' : 'warning',
      deltas: [{ value: remainderMetric.delta, format: 'money', invert: true }],
    },
  ];

  const closingTiles: CompareTileConfig[] = [
    {
      key: 'total',
      label: 'Сумма (КС2 + УПД)',
      metric: metric('closed'),
      icon: PieChart,
      tone: 'accent',
      deltas: [
        { value: metric('closed').delta, format: 'money' },
        { value: totalDocsMetric.delta, format: 'number', suffix: ' шт.' },
      ],
    },
    {
      key: 'ks2',
      label: 'КС2',
      metric: metric('ks2Sum'),
      icon: ClipboardList,
      tone: 'neutral',
      deltas: [
        { value: metric('ks2Sum').delta, format: 'money' },
        { value: metric('ks2Count').delta, format: 'number', suffix: ' шт.' },
      ],
    },
    {
      key: 'upd',
      label: 'УПД',
      metric: metric('updSum'),
      icon: FileCheck2,
      tone: 'neutral',
      deltas: [
        { value: metric('updSum').delta, format: 'money' },
        { value: metric('updCount').delta, format: 'number', suffix: ' шт.' },
      ],
    },
    {
      key: 'ks2Paid',
      label: 'КС2 оплачено',
      metric: metric('ks2PaidSum'),
      icon: CheckCircle2,
      tone: 'success',
      deltas: [
        { value: metric('ks2PaidSum').delta, format: 'money' },
        { value: metric('ks2PaidCount').delta, format: 'number', suffix: ' шт.' },
      ],
    },
    {
      key: 'ks2Work',
      label: 'КС2 в работе',
      metric: metric('ks2WorkSum'),
      icon: Clock,
      tone: 'neutral',
      deltas: [
        { value: metric('ks2WorkSum').delta, format: 'money' },
        { value: metric('ks2WorkCount').delta, format: 'number', suffix: ' шт.' },
      ],
    },
    {
      key: 'ks2Waiting',
      label: 'Ожидаем КС',
      metric: metric('ks2Awaiting'),
      icon: Hourglass,
      tone: 'warning',
      deltas: [
        { value: metric('ks2Awaiting').delta, format: 'number', suffix: ' шт.', invert: true },
      ],
    },
  ];

  const baseDateValue = compareMode && baseData ? baseData.date : compareData?.date ?? '';
  const hasComparison = Boolean(compareMode && baseData);

  function buildExportSheets(): ExportSheet[] {
    if (!comparison || !compareData) return [];
    const baseLabel = compareMode && baseData ? dateLabel(baseData.date) : dateLabel(compareData.date);
    const compareLabel = dateLabel(compareData.date);
    const keyMetricKeys = [
      'contracts',
      'cost',
      'paid',
      'closed',
      'remainder',
      'ks2Count',
      'ks2Sum',
      'updSum',
    ];
    const keyMetrics = keyMetricKeys
      .map((key) => comparison.metrics.find((item) => item.key === key))
      .filter((item): item is CompareMetric => Boolean(item));

    const trendRows = trendPoints.map((point, index) => {
      const previous = index > 0 ? trendPoints[index - 1] : null;
      return [
        point.label,
        point.paid,
        previous ? point.paid - previous.paid : null,
        point.closed,
        previous ? point.closed - previous.closed : null,
        point.remainder,
        previous ? point.remainder - previous.remainder : null,
      ];
    });

    const entitySheet = (
      name: string,
      rows: typeof topContractors,
      metricKey: CompareEntityMetric,
      mode: TopEntitySortMode,
      kindLabel: string,
    ): ExportSheet => ({
      name,
      description: compareMode
        ? `${ENTITY_METRIC_LABELS[metricKey]} · ${ENTITY_MODE_LABELS[mode]}`
        : ENTITY_METRIC_LABELS[metricKey],
      countLabel: 'Строк',
      totals: false,
      columns: [
        { header: '№', format: 'integer', total: false },
        { header: kindLabel },
        { header: 'Договоров', format: 'integer' },
        { header: ENTITY_METRIC_LABELS[metricKey], format: 'money' },
        ...(compareMode
          ? [
              { header: 'Изменение', format: 'money' as const },
              { header: 'Было', format: 'money' as const },
            ]
          : []),
      ],
      rows: rows.map((row, index) =>
        compareMode
          ? [index + 1, row.name, row.contracts, row.value, row.delta, row.baseValue]
          : [index + 1, row.name, row.contracts, row.value],
      ),
    });

    const sheets: ExportSheet[] = [
      {
        name: 'Показатели',
        countLabel: 'Показателей',
        description: compareMode ? `${baseLabel} → ${compareLabel}` : compareLabel,
        stats: keyMetrics.map((item) => ({
          label: item.label,
          value: formatCompareMetric(item, item.compare),
          hint: compareMode
            ? `Δ ${formatDelta(item)} · было ${formatCompareMetric(item, item.base)}`
            : compareLabel,
        })),
        columns: compareMode
          ? [
              { header: 'Показатель' },
              { header: baseLabel },
              { header: compareLabel },
              { header: 'Изменение' },
            ]
          : [{ header: 'Показатель' }, { header: compareLabel }],
        rows: comparison.metrics.map((item) =>
          compareMode
            ? [
                item.label,
                formatCompareMetric(item, item.base),
                formatCompareMetric(item, item.compare),
                formatDelta(item),
              ]
            : [item.label, formatCompareMetric(item, item.compare)],
        ),
      },
      {
        name: 'Дебиторская задолженность',
        countLabel: 'Снимков',
        totals: false,
        columns: [
          { header: 'Дата выгрузки' },
          { header: 'Оплачено', format: 'money', total: false },
          { header: 'Изменение оплачено', format: 'money', total: false },
          { header: 'Закрыто', format: 'money', total: false },
          { header: 'Изменение закрыто', format: 'money', total: false },
          { header: 'Дебиторка', format: 'money', total: false },
          { header: 'Изменение дебиторки', format: 'money', total: false },
        ],
        rows: trendRows,
      },
      entitySheet('Топ-10 подрядчиков', topContractors, contractorMetric, contractorMode, 'Подрядчик'),
      entitySheet('Топ-10 объектов', topObjects, objectMetric, objectMode, 'Объект'),
    ];

    if (paymentStructure) {
      sheets.push({
        name: 'Структура оплат',
        countLabel: 'Категорий',
        description: compareMode ? `${baseLabel} → ${compareLabel}` : compareLabel,
        columns: compareMode
          ? [
              { header: 'Категория' },
              { header: `${baseLabel}, сумма`, format: 'money' },
              { header: `${baseLabel}, шт.`, format: 'integer' },
              { header: `${compareLabel}, сумма`, format: 'money' },
              { header: `${compareLabel}, шт.`, format: 'integer' },
              { header: 'Изменение, сумма', format: 'money' },
              { header: 'Изменение, шт.', format: 'integer' },
            ]
          : [
              { header: 'Категория' },
              { header: `${compareLabel}, сумма`, format: 'money' },
              { header: `${compareLabel}, шт.`, format: 'integer' },
            ],
        rows: paymentStructure.rows.map((row) =>
          compareMode
            ? [
                row.category,
                row.baseSum,
                row.baseCount,
                row.compareSum,
                row.compareCount,
                row.deltaSum,
                row.deltaCount,
              ]
            : [row.category, row.compareSum, row.compareCount],
        ),
      });
    }

    sheets.push({
      name: 'Статусы КС2',
      countLabel: 'Статусов',
      description: activeTransition
        ? `Переход: ${activeTransition.from} → ${activeTransition.to}`
        : compareMode
          ? `${compareLabel} и изменения к ${baseLabel}`
          : compareLabel,
      columns: compareMode
        ? [
            { header: 'Статус' },
            { header: `${compareLabel}, шт.`, format: 'integer' },
            { header: 'Δ шт.', format: 'integer' },
            { header: `${compareLabel}, сумма`, format: 'money' },
            { header: 'Δ сумма', format: 'money' },
          ]
        : [
            { header: 'Статус' },
            { header: `${compareLabel}, шт.`, format: 'integer' },
            { header: `${compareLabel}, сумма`, format: 'money' },
          ],
      rows: visibleKs2StatusDeltas.map((item) =>
        compareMode
          ? [
              item.status,
              item.compareCount,
              item.compareCount - item.baseCount,
              item.compareSum,
              item.compareSum - item.baseSum,
            ]
          : [item.status, item.compareCount, item.compareSum],
      ),
    });

    if (compareMode) {
      sheets.push({
        name: 'Переходы статусов КС2',
        countLabel: 'Переходов',
        columns: [
          { header: 'Было' },
          { header: 'Стало' },
          { header: 'Документов', format: 'integer' },
          { header: 'Сумма', format: 'money' },
        ],
        rows: comparison.ks2Transitions.map((item) => [
          item.from,
          item.to,
          item.count,
          item.sum,
        ]),
      });

      if (visibleKs2StatusChanges.length > 0) {
        sheets.push({
          name: 'Изменившие статус КС2',
          countLabel: 'КС2',
          columns: [
            { header: 'КС2' },
            { header: 'Детали' },
            { header: 'Было' },
            { header: 'Стало' },
            { header: 'Сумма', format: 'money' },
          ],
          rows: visibleKs2StatusChanges.map((change) => [
            change.title,
            change.detail,
            change.from,
            change.to,
            change.sum,
          ]),
        });
      }

      sheets.push({
        name: 'Резкие изменения сумм',
        countLabel: 'Изменений',
        totals: false,
        columns: [
          { header: 'Договор' },
          { header: 'Детали' },
          { header: 'Показатель' },
          { header: 'Было', format: 'money', total: false },
          { header: 'Стало', format: 'money', total: false },
          { header: 'Изменение', format: 'money', total: false },
          { header: 'Изменение, %', format: 'percent', total: false },
        ],
        rows: anomalies.map((item) => [
          item.title,
          item.detail,
          item.fieldLabel,
          item.baseValue,
          item.compareValue,
          item.delta,
          item.percent ?? '',
        ]),
      });

      sheets.push(
        buildDiffExportSheet('Договоры (изменения)', comparison.contracts),
        buildDiffExportSheet('КС2 (изменения)', comparison.ks2),
        buildDiffExportSheet('УПД (изменения)', comparison.upd),
        buildDiffExportSheet('Оплаты (изменения)', comparison.oplaty),
      );
    }

    return sheets;
  }

  function buildExportMeta(): ExportMeta {
    if (!comparison || !compareData) return { title: 'Аналитика' };
    return {
      title: 'Аналитика',
      subtitle:
        compareMode && baseData
          ? `${dateLabel(baseData.date)} → ${dateLabel(compareData.date)}`
          : dateLabel(compareData.date),
      sourceDate: compareData.meta?.exportedAt ?? compareData.date,
      filters: [
        `Данные на: ${dateLabel(compareData.date)}`,
        ...(compareMode && baseData ? [`Сравнить с: ${dateLabel(baseData.date)}`] : []),
        ...(activeTransition
          ? [`Переход КС2: ${activeTransition.from} → ${activeTransition.to}`]
          : []),
      ],
      note: excludeCis
        ? 'Города CIS исключены из выгрузки. Экспорт текущего состояния раздела аналитики.'
        : 'Экспорт текущего состояния раздела аналитики.',
    };
  }

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Аналитика"
        actions={
          comparison && compareData ? (
            <ExportActions
              defaultFileName={defaultExportName('Аналитика')}
              getSheets={buildExportSheets}
              getMeta={buildExportMeta}
            />
          ) : undefined
        }
      />

      {dates.length === 0 ? (
        <Card>
          <EmptyState
            title="Снимков данных пока нет"
            description="Ежедневный снимок сохраняется автоматически в 20:00. Также добавьте его вручную командой npm run snapshot:data."
          />
        </Card>
      ) : (
        <>
          <Card className="p-4 sm:p-5">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-2.5">
              <span className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-line bg-surface-2/40 px-3 text-xs text-muted">
                Данные на:
                <span className="font-semibold text-ink">{dateLabel(latestDate)}</span>
              </span>
              {dates.length > 1 ? (
                <Button
                  type="button"
                  variant={compareMode ? 'soft' : 'secondary'}
                  size="sm"
                  aria-pressed={compareMode}
                  onClick={toggleCompareMode}
                >
                  <GitCompareArrows size={14} />
                  {compareMode ? 'Сравнение включено' : 'Сравнить с датой'}
                </Button>
              ) : (
                <p className="text-meta text-muted">
                  Доступен только один снимок — сравнение появится после следующей даты.
                </p>
              )}
              <div className="flex flex-wrap items-center gap-2 border-l border-line pl-3">
                <span className="text-meta text-muted">Сравнить с</span>
                <DatePicker
                  value={compareMode ? effectiveCompareDate : ''}
                  onChange={changeCompareDate}
                  availableDates={dates.filter((date) => date !== latestDate)}
                  todayDate={latestDate}
                  showToday={false}
                  clearable={false}
                  formatValue={dateLabel}
                  ariaLabel="Дата для сравнения"
                  className="w-[150px]"
                />
                <Button
                  type="button"
                  variant={
                    compareMode && effectiveCompareDate === weekPresetDate ? 'soft' : 'ghost'
                  }
                  size="sm"
                  aria-pressed={compareMode && effectiveCompareDate === weekPresetDate}
                  onClick={() => applyPreset('week')}
                  disabled={!weekPresetDate}
                >
                  Неделя
                </Button>
                <Button
                  type="button"
                  variant={
                    compareMode && effectiveCompareDate === monthPresetDate ? 'soft' : 'ghost'
                  }
                  size="sm"
                  aria-pressed={compareMode && effectiveCompareDate === monthPresetDate}
                  onClick={() => applyPreset('month')}
                  disabled={!monthPresetDate}
                >
                  Месяц
                </Button>
              </div>
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={() => setLoadToken((value) => value + 1)}
                disabled={state === 'loading'}
                className="ml-auto"
              >
                <RefreshCw size={14} />
                Обновить
              </Button>
            </div>
          </Card>

          {state === 'loading' ? (
            <div className="flex flex-col gap-3">
              <Skeleton className="h-10 w-64" />
              <Skeleton className="h-72 w-full" />
              <Skeleton className="h-40 w-full" />
            </div>
          ) : null}

          {state === 'error' ? (
            <ErrorNotice
              title="Не удалось загрузить снимки"
              description={error ?? undefined}
              action={
                <Button size="sm" onClick={() => setLoadToken((value) => value + 1)}>
                  Повторить
                </Button>
              }
            />
          ) : null}

          {state === 'ready' && comparison && compareData ? (
            <>
              <section aria-label="Показатели договоров" className="flex flex-col gap-2.5">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <h2 className="text-meta font-semibold uppercase tracking-label text-muted">
                    Договоры
                  </h2>
                  <span className="text-meta tabular-nums text-muted">
                    {compareMode && baseData
                      ? `${dateLabel(baseData.date)} → ${dateLabel(compareData.date)}`
                      : dateLabel(compareData.date)}
                  </span>
                </div>
                <CompareTiles
                  items={contractTiles}
                  columnsClassName="grid-cols-2 sm:grid-cols-3 xl:grid-cols-5"
                  comparisonEnabled={compareMode}
                />
              </section>

              <section aria-label="Показатели закрытий" className="flex flex-col gap-2.5">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <h2 className="text-meta font-semibold uppercase tracking-label text-muted">
                    Закрытия
                  </h2>
                  <span className="text-meta tabular-nums text-muted">
                    {compareMode && baseData
                      ? `${dateLabel(baseData.date)} → ${dateLabel(compareData.date)}`
                      : dateLabel(compareData.date)}
                  </span>
                </div>
                <CompareTiles
                  items={closingTiles}
                  columnsClassName="grid-cols-2 sm:grid-cols-3 xl:grid-cols-6"
                  comparisonEnabled={compareMode}
                />
              </section>

              <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
                <CompareTopEntitiesTable
                  title="Топ-10 подрядчиков"
                  kind="contractor"
                  rows={topContractors}
                  metric={contractorMetric}
                  onMetricChange={setContractorMetric}
                  mode={contractorMode}
                  onModeChange={setContractorMode}
                  comparisonEnabled={compareMode}
                  baseDate={compareMode && baseData ? baseData.date : compareData.date}
                  compareDate={compareData.date}
                  latestDate={latestDate}
                  onOpen={(name) => openEntityCard('contractor', name)}
                />
                <CompareTopEntitiesTable
                  title="Топ-10 объектов"
                  kind="object"
                  rows={topObjects}
                  metric={objectMetric}
                  onMetricChange={setObjectMetric}
                  mode={objectMode}
                  onModeChange={setObjectMode}
                  comparisonEnabled={compareMode}
                  baseDate={compareMode && baseData ? baseData.date : compareData.date}
                  compareDate={compareData.date}
                  latestDate={latestDate}
                  onOpen={(name) => openEntityCard('object', name)}
                />
              </div>

              <SnapshotTrendCard
                points={trendPoints}
                loading={trendLoading}
                error={trendError}
                baseDate={compareMode && baseData ? baseData.date : ''}
                compareDate={compareData.date}
                onRetry={() => setTrendRetryToken((value) => value + 1)}
              />

              {paymentStructure ? (
                <ComparePaymentStructureCard
                  structure={paymentStructure}
                  comparisonEnabled={compareMode}
                  baseDate={compareMode && baseData ? baseData.date : compareData.date}
                  compareDate={compareData.date}
                  latestDate={latestDate}
                />
              ) : null}

              <Card>
                <CardHeader className="border-b border-line/70">
                  <div>
                    <CardTitle>КС2</CardTitle>
                    <CardDescription>
                      {hasComparison
                        ? `${dateLabel(baseDateValue)} → ${dateLabel(compareData.date)}`
                        : dateLabel(compareData.date)}
                    </CardDescription>
                  </div>
                </CardHeader>
                {hasComparison ? (
                  <div className="grid grid-cols-1 gap-3 p-4 sm:grid-cols-2 sm:p-5">
                    <Ks2MetricTile
                      label="Новые КС"
                      count={comparison.ks2Summary.addedCount}
                      money={comparison.ks2Summary.addedSum}
                      tone="text-success"
                    />
                    <Ks2MetricTile
                      label="Изменили статус"
                      count={comparison.ks2Summary.statusChangedCount}
                      tone={
                        comparison.ks2Summary.statusChangedCount > 0 ? 'text-warning' : undefined
                      }
                    />
                  </div>
                ) : null}

                {comparison.ks2StatusDeltas.length > 0 ? (
                  <div
                    className={cn(
                      'px-4 py-4 sm:px-5',
                      hasComparison && 'border-t border-line',
                    )}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h3 className="text-xs font-semibold text-ink">Статусы КС2</h3>
                      <span className="text-meta text-muted">
                        Нажмите на статус, чтобы открыть раздел «Закрытия» с этим фильтром
                      </span>
                    </div>
                    <div className="mt-2 max-h-[320px] overflow-auto rounded-xl border border-line">
                      <table
                        className={cn(
                          'w-full border-separate border-spacing-0 text-xs',
                          hasComparison ? 'min-w-[680px]' : 'min-w-[460px]',
                        )}
                      >
                        <thead>
                          <tr>
                            <th className={tableHeadCellClass}>
                              Статус
                            </th>
                            <th className={cn(tableHeadCellClass, 'text-right')}>
                              {dateLabel(compareData.date)}, шт.
                            </th>
                            {hasComparison ? (
                              <th className={cn(tableHeadCellClass, 'text-right')}>
                                Δ шт.
                              </th>
                            ) : null}
                            <th className={cn(tableHeadCellClass, 'text-right')}>
                              {dateLabel(compareData.date)}, сумма
                            </th>
                            {hasComparison ? (
                              <th className={cn(tableHeadCellClass, 'text-right')}>
                                Δ сумма
                              </th>
                            ) : null}
                          </tr>
                        </thead>
                        <tbody>
                          {visibleKs2StatusDeltas.map((item) => {
                            const countDelta = item.compareCount - item.baseCount;
                            const sumDelta = item.compareSum - item.baseSum;
                            return (
                              <tr
                                key={item.status}
                                tabIndex={0}
                                onClick={() => openClosingsStatus(item.status)}
                                onKeyDown={(event) => {
                                  if (event.key === 'Enter' || event.key === ' ') {
                                    event.preventDefault();
                                    openClosingsStatus(item.status);
                                  }
                                }}
                                title={`Открыть в «Закрытиях»: ${item.status}`}
                                    className="cursor-pointer outline-none transition-colors hover:bg-surface-2/40 focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-accent/40"
                              >
                                <td className={cn(tableCellClass, 'font-medium text-ink')}>
                                  {item.status}
                                </td>
                                <td className="border-b border-line/60 px-2.5 py-2 text-right tabular-nums text-ink">
                                  {formatNumber(item.compareCount)}
                                </td>
                                {hasComparison ? (
                                  <td
                                    className={cn(
                                      'border-b border-line/60 px-2.5 py-2 text-right tabular-nums',
                                      deltaTone(countDelta),
                                    )}
                                  >
                                    {countDelta === 0 ? '—' : signedCount(countDelta)}
                                  </td>
                                ) : null}
                                <td className="border-b border-line/60 px-2.5 py-2 text-right tabular-nums text-ink">
                                  {formatMoney(item.compareSum)}
                                </td>
                                {hasComparison ? (
                                  <td
                                    className={cn(
                                      'border-b border-line/60 px-2.5 py-2 text-right tabular-nums',
                                      deltaTone(sumDelta),
                                    )}
                                  >
                                    {sumDelta === 0 ? '—' : signedMoney(sumDelta)}
                                  </td>
                                ) : null}
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  </div>
                ) : null}

                {hasComparison ? (
                  comparison.ks2Transitions.length > 0 ? (
                  <div className="border-t border-line px-4 py-4 sm:px-5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => setTransitionsOpen((value) => !value)}
                        aria-expanded={transitionsOpen}
                        className="inline-flex items-center gap-1.5 text-xs font-semibold text-ink"
                      >
                        {transitionsOpen ? (
                          <ChevronDown size={15} />
                        ) : (
                          <ChevronRight size={15} />
                        )}
                        Переходы статусов
                      </button>
                      {activeTransition ? (
                        <button
                          type="button"
                          onClick={() => setTransitionFilter(null)}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-accent/35 bg-accent-soft/60 px-2.5 py-1 text-meta font-medium text-accent transition-colors hover:border-accent/55 hover:bg-accent-soft"
                        >
                          Переход: {activeTransition.from} → {activeTransition.to}
                          <X size={12} />
                        </button>
                      ) : (
                        <span className="text-meta text-muted">
                          Раскройте список и выберите переход, чтобы отфильтровать статусы и КС2
                        </span>
                      )}
                    </div>
                    {transitionsOpen ? (
                      <div className="mt-2 overflow-x-auto rounded-xl border border-line">
                        <table className="w-full min-w-[460px] border-separate border-spacing-0 text-xs">
                          <thead>
                            <tr>
                              <th className={tableHeadCellClass}>
                                Было
                              </th>
                              <th className={tableHeadCellClass}>
                                Стало
                              </th>
                              <th className={cn(tableHeadCellClass, 'text-right')}>
                                Документов
                              </th>
                              <th className={cn(tableHeadCellClass, 'text-right')}>
                                Сумма
                              </th>
                            </tr>
                          </thead>
                          <tbody>
                            {comparison.ks2Transitions.map((transition, index) => {
                              const key = `${transition.from}|${transition.to}`;
                              const active = transitionFilter === key;
                              return (
                                <tr
                                  key={`${transition.from}-${transition.to}-${index}`}
                                  onClick={() => setTransitionFilter(active ? null : key)}
                                  title="Нажмите, чтобы отфильтровать статусы и показать конкретные КС2"
                                  className={cn(
                                    'cursor-pointer outline-none transition-colors hover:bg-surface-2/40 focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-accent/40',
                                    active && 'bg-accent-soft/50',
                                  )}
                                >
                                  <td className={tableCellClass}>
                                    {transition.from}
                                  </td>
                                  <td className={cn(tableCellClass, 'font-medium text-ink')}>
                                    {transition.to}
                                  </td>
                                  <td className={cn(tableCellClass, 'text-right tabular-nums text-ink')}>
                                    {formatNumber(transition.count)}
                                  </td>
                                  <td className={cn(tableCellClass, 'text-right tabular-nums text-ink')}>
                                    {formatMoney(transition.sum)}
                                  </td>
                                </tr>
                              );
                            })}
                          </tbody>
                        </table>
                      </div>
                    ) : null}
                  </div>
                  ) : (
                    <div className="border-t border-line px-4 py-3 text-xs text-muted sm:px-5">
                      Смен статусов КС2 между выбранными датами нет.
                    </div>
                  )
                ) : null}

                {hasComparison && activeTransition ? (
                  <div className="border-t border-line px-4 py-4 sm:px-5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => setKs2ChangesOpen((value) => !value)}
                        aria-expanded={ks2ChangesOpen}
                        className="inline-flex items-center gap-1.5 text-xs font-semibold text-ink"
                      >
                        {ks2ChangesOpen ? (
                          <ChevronDown size={15} />
                        ) : (
                          <ChevronRight size={15} />
                        )}
                        Конкретные КС2, изменившие статус ·{' '}
                        {formatNumber(visibleKs2StatusChanges.length)}
                      </button>
                      <button
                        type="button"
                        onClick={() => setTransitionFilter(null)}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-accent/35 bg-accent-soft/60 px-2.5 py-1 text-meta font-medium text-accent transition-colors hover:border-accent/55 hover:bg-accent-soft"
                      >
                        {activeTransition.from} → {activeTransition.to}
                        <X size={12} />
                      </button>
                    </div>
                    {ks2ChangesOpen ? (
                      visibleKs2StatusChanges.length === 0 ? (
                        <p className="mt-2 text-meta text-muted">
                          Для выбранного перехода изменивших статус КС2 нет.
                        </p>
                      ) : (
                        <>
                          <div className="mt-2 max-h-[320px] overflow-auto rounded-xl border border-line">
                            <table className="w-full min-w-[680px] border-separate border-spacing-0 text-xs">
                              <thead>
                                <tr>
                                  <th className={tableHeadCellClass}>
                                    КС2
                                  </th>
                                  <th className={tableHeadCellClass}>
                                    Было
                                  </th>
                                  <th className={tableHeadCellClass}>
                                    Стало
                                  </th>
                                  <th className={cn(tableHeadCellClass, 'text-right')}>
                                    Сумма
                                  </th>
                                </tr>
                              </thead>
                              <tbody>
                                {visibleKs2StatusChanges.slice(0, MAX_ITEMS).map((change) => (
                                  <tr
                                    key={change.key}
                                    tabIndex={0}
                                    onClick={() => openContractCard(change)}
                                    onKeyDown={(event) => {
                                      if (event.key === 'Enter' || event.key === ' ') {
                                        event.preventDefault();
                                        openContractCard(change);
                                      }
                                    }}
                                    title="Открыть карточку договора"
                                className="cursor-pointer outline-none transition-colors hover:bg-surface-2/40 focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-accent/40"
                                  >
                                    <td className="max-w-[360px] border-b border-line/60 px-3 py-2">
                                      <p className="break-words font-medium text-ink">
                                        {change.title}
                                      </p>
                                      <p className="mt-0.5 break-words text-meta text-muted">
                                        {change.detail}
                                      </p>
                                    </td>
                                    <td className={tableCellClass}>
                                      {change.from}
                                    </td>
                                    <td className={cn(tableCellClass, 'font-medium text-ink')}>
                                      {change.to}
                                    </td>
                                    <td className={cn(tableCellClass, 'text-right tabular-nums text-ink')}>
                                      {formatMoney(change.sum)}
                                    </td>
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          </div>
                          {visibleKs2StatusChanges.length > MAX_ITEMS ? (
                            <p className="mt-1 text-meta text-muted">
                              Показаны первые {MAX_ITEMS} из{' '}
                              {formatNumber(visibleKs2StatusChanges.length)}
                            </p>
                          ) : null}
                        </>
                      )
                    ) : null}
                  </div>
                ) : null}
              </Card>

              {hasComparison ? (
                <>
                  <CompareAnomaliesCard anomalies={anomalies} />

                  <DiffSection
                    title="Договоры"
                    diff={comparison.contracts}
                    baseDate={baseDateValue}
                    compareDate={compareData.date}
                    latestDate={latestDate}
                    onOpen={openContractCard}
                  />
                  <DiffSection
                    title="КС2"
                    diff={comparison.ks2}
                    baseDate={baseDateValue}
                    compareDate={compareData.date}
                    latestDate={latestDate}
                    onOpen={openContractCard}
                  />
                  <DiffSection
                    title="УПД"
                    diff={comparison.upd}
                    baseDate={baseDateValue}
                    compareDate={compareData.date}
                    latestDate={latestDate}
                    onOpen={openContractCard}
                  />
                  <DiffSection
                    title="Оплаты"
                    diff={comparison.oplaty}
                    baseDate={baseDateValue}
                    compareDate={compareData.date}
                    latestDate={latestDate}
                    onOpen={openContractCard}
                  />
                </>
              ) : null}
            </>
          ) : null}
        </>
      )}
    </div>
  );
}

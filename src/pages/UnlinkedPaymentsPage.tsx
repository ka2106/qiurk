import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { useSearchParams } from 'react-router';
import { useVirtualizer } from '@tanstack/react-virtual';
import {
  Banknote,
  Calendar,
  ChevronDown,
  ChevronRight,
  FileWarning,
  Layers,
  Link2,
  MapPin,
  Search,
  Tag,
  Unlink,
  Users,
  X,
} from 'lucide-react';
import { Badge } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { Select, TextInput } from '../components/ui/Controls';
import { ExportActions } from '../components/ui/ExportActions';
import { EmptyState, ErrorNotice, Skeleton } from '../components/ui/Feedback';
import { FilterChip } from '../components/ui/FilterChip';
import { FilterField } from '../components/ui/FilterField';
import { FilterResetButton } from '../components/ui/FilterResetButton';
import { MultiSelect } from '../components/ui/MultiSelect';
import { SortableTh } from '../components/ui/SortableTh';
import { StatCard } from '../components/ui/StatCard';
import { TableFooter } from '../components/ui/TableFooter';
import { tableCellClass, tableHeadCellClass } from '../components/ui/tableStyles';
import {
  tileContentClass,
  tileHintClass,
  tileIconClass,
  tileInteractiveClass,
  tileLabelClass,
  tileLabelRowClass,
  tileValueClass,
} from '../components/ui/tileStyles';
import { Tooltip } from '../components/ui/Tooltip';
import { PageHeader } from '../components/layout/PageHeader';
import { usePageTitle } from '../hooks/usePageTitle';
import { useQiurkData } from '../hooks/useQiurkData';
import { excludeCisObjects } from '../lib/cis';
import { cn } from '../lib/cn';
import { collectExportContext } from '../lib/exportShared';
import { defaultExportName, type ExportMeta, type ExportRequestOptions } from '../lib/excel';
import {
  formatDate,
  formatMoney,
  formatMoneyCompact,
  formatNumber,
  formatPercent,
} from '../lib/format';
import { errorMessage, fetchOplatyCached } from '../data/source';
import { useSortState, type SortState } from '../lib/sort';
import {
  UNLINKED_GROUP_OPTIONS,
  UNLINKED_LINK_DESCRIPTIONS,
  UNLINKED_LINK_LABELS,
  buildCanonicalLabels,
  filterUnlinkedRows,
  groupUnlinkedRows,
  isUnlinkedPayment,
  normalizeEntityKey,
  sortUnlinkedRows,
  summarizeUnlinkedLinks,
  toUnlinkedPaymentRow,
  type UnlinkedGroupMode,
  type UnlinkedLinkKind,
  type UnlinkedPaymentGroup,
  type UnlinkedPaymentRow,
  type UnlinkedSortKey,
} from '../lib/unlinkedPayments';
import type { OplataRow } from '../types/qiurk';

const GROUP_MODES = new Set<UnlinkedGroupMode>(
  UNLINKED_GROUP_OPTIONS.map((option) => option.value),
);

type UnlinkedTableItem =
  | { kind: 'group'; key: string; group: UnlinkedPaymentGroup }
  | { kind: 'row'; key: string; row: UnlinkedPaymentRow };

interface UnlinkedTableProps {
  rows: UnlinkedPaymentRow[];
  groups: UnlinkedPaymentGroup[] | null;
  collapsedGroups: ReadonlySet<string>;
  onToggleGroup: (key: string) => void;
  sort: SortState<UnlinkedSortKey>;
  onSort: (key: UnlinkedSortKey) => void;
  selectedObjectKeys: ReadonlySet<string>;
  selectedContractorKeys: ReadonlySet<string>;
  onToggleObject: (key: string) => void;
  onToggleContractor: (key: string) => void;
}

function UnlinkedPaymentsTable({
  rows,
  groups,
  collapsedGroups,
  onToggleGroup,
  sort,
  onSort,
  selectedObjectKeys,
  selectedContractorKeys,
  onToggleObject,
  onToggleContractor,
}: UnlinkedTableProps) {
  const scrollRef = useRef<HTMLDivElement>(null);
  const rowHeight = 46;
  const items = useMemo<UnlinkedTableItem[]>(() => {
    if (!groups) return rows.map((row) => ({ kind: 'row', key: `row:${row.key}`, row }));
    const result: UnlinkedTableItem[] = [];
    for (const group of groups) {
      result.push({ kind: 'group', key: `group:${group.key}`, group });
      if (!collapsedGroups.has(group.key)) {
        for (const row of group.rows) {
          result.push({ kind: 'row', key: `row:${row.key}`, row });
        }
      }
    }
    return result;
  }, [rows, groups, collapsedGroups]);

  // TanStack Virtual несовместим с React Compiler; компонент сознательно не мемоизируется.
  // eslint-disable-next-line react-hooks/incompatible-library
  const virtualizer = useVirtualizer({
    count: items.length,
    getScrollElement: () => scrollRef.current,
    estimateSize: () => rowHeight,
    overscan: 14,
  });

  useEffect(() => {
    virtualizer.measure();
  }, [virtualizer, items.length]);

  const virtualRows = virtualizer.getVirtualItems();
  const paddingTop = virtualRows.length > 0 ? virtualRows[0].start : 0;
  const paddingBottom =
    virtualRows.length > 0
      ? virtualizer.getTotalSize() - virtualRows[virtualRows.length - 1].end
      : 0;

  return (
    <div
      ref={scrollRef}
      role="region"
      aria-label="Платежи вне договоров"
      tabIndex={0}
      className="table-scroll h-[min(64vh,720px)] min-h-[380px] overflow-auto overscroll-contain outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-accent/30"
    >
      <table className="w-full min-w-[1080px] table-fixed border-separate border-spacing-0 text-xs">
        <colgroup>
          <col style={{ width: '10%' }} />
          <col style={{ width: '12%' }} />
          <col style={{ width: '24%' }} />
          <col style={{ width: '22%' }} />
          <col style={{ width: '20%' }} />
          <col style={{ width: '12%' }} />
        </colgroup>
        <thead>
          <tr>
            <SortableTh label="Дата" sortKey="date" sort={sort} onSort={onSort} className={tableHeadCellClass} />
            <SortableTh label="Сумма" sortKey="amount" sort={sort} onSort={onSort} className={tableHeadCellClass} alignRight />
            <SortableTh label="Назначение" sortKey="purpose" sort={sort} onSort={onSort} className={tableHeadCellClass} />
            <SortableTh label="Подрядчик" sortKey="contractor" sort={sort} onSort={onSort} className={tableHeadCellClass} />
            <SortableTh label="Объект" sortKey="object" sort={sort} onSort={onSort} className={tableHeadCellClass} />
            <SortableTh label="ID A" sortKey="idA" sort={sort} onSort={onSort} className={tableHeadCellClass} alignRight />
          </tr>
        </thead>
        <tbody>
          {paddingTop > 0 ? (
            <tr aria-hidden>
              <td colSpan={6} className="h-0 p-0" style={{ height: paddingTop }} />
            </tr>
          ) : null}

          {virtualRows.map((virtualRow) => {
            const item = items[virtualRow.index];
            if (!item) return null;

            if (item.kind === 'group') {
              const { group } = item;
              const collapsed = collapsedGroups.has(group.key);
              return (
                <tr key={item.key} style={{ height: rowHeight }}>
                  <td colSpan={6} className="border-b border-line/70 bg-surface-2/45 p-0">
                    <button
                      type="button"
                      aria-expanded={!collapsed}
                      onClick={() => onToggleGroup(group.key)}
                      title="Свернуть или развернуть группу"
                      style={{ height: rowHeight }}
                      className="flex w-full items-center gap-2 px-3 text-left transition-colors hover:bg-surface-2/75"
                    >
                      {collapsed ? (
                        <ChevronRight size={15} className="shrink-0 text-muted" />
                      ) : (
                        <ChevronDown size={15} className="shrink-0 text-muted" />
                      )}
                      <span className="flex min-w-0 flex-1 items-baseline gap-2">
                        <span className="truncate text-xs font-semibold text-ink">{group.label}</span>
                        {group.detail ? (
                          <span className="hidden truncate text-meta text-muted sm:inline">
                            {group.detail}
                          </span>
                        ) : null}
                      </span>
                      <span className="shrink-0 text-meta tabular-nums text-muted">
                        {formatNumber(group.count)} шт. · {formatPercent(group.share)}
                      </span>
                      <span
                        className="w-24 shrink-0 text-right text-xs font-semibold tabular-nums text-ink"
                        title={formatMoney(group.sum)}
                      >
                        {formatMoneyCompact(group.sum)}
                      </span>
                    </button>
                  </td>
                </tr>
              );
            }

            const { row } = item;
            const objectActive = selectedObjectKeys.has(row.objectKey);
            const contractorActive = selectedContractorKeys.has(row.contractorKey);

            return (
              <tr
                key={item.key}
                style={{ height: rowHeight }}
                className={cn(
                  'transition-colors hover:bg-accent-soft/35',
                  groups && 'bg-surface/60',
                )}
              >
                <td className={cn(tableCellClass, 'whitespace-nowrap tabular-nums')}>
                  {formatDate(row.date)}
                </td>
                <td className={cn(tableCellClass, 'whitespace-nowrap text-right font-medium tabular-nums text-ink')}>
                  {formatMoney(row.amount)}
                </td>
                <td className={tableCellClass}>
                  <div className="w-full truncate">{row.purpose || '—'}</div>
                </td>
                <td className={tableCellClass}>
                  {row.contractor ? (
                    <Tooltip
                      content={
                        contractorActive
                          ? `Снять фильтр по подрядчику: ${row.contractor}`
                          : `Фильтровать по подрядчику: ${row.contractor}`
                      }
                    >
                      <button
                        type="button"
                        aria-pressed={contractorActive}
                        onClick={() => onToggleContractor(row.contractorKey)}
                        className={cn(
                          'inline-flex w-full items-center gap-1.5 truncate text-left transition-colors hover:text-accent',
                          contractorActive ? 'text-accent' : 'text-ink-soft',
                        )}
                      >
                        {contractorActive ? (
                          <span aria-hidden className="size-1.5 shrink-0 rounded-full bg-accent" />
                        ) : null}
                        <span className="truncate">{row.contractor}</span>
                      </button>
                    </Tooltip>
                  ) : (
                    <span className="text-muted">—</span>
                  )}
                </td>
                <td className={tableCellClass}>
                  {row.object ? (
                    <Tooltip
                      content={
                        objectActive
                          ? `Снять фильтр по объекту: ${row.object}`
                          : `Фильтровать по объекту: ${row.object}`
                      }
                    >
                      <button
                        type="button"
                        aria-pressed={objectActive}
                        onClick={() => onToggleObject(row.objectKey)}
                        className={cn(
                          'inline-flex w-full items-center gap-1.5 truncate text-left transition-colors hover:text-accent',
                          objectActive ? 'text-accent' : 'text-ink-soft',
                        )}
                      >
                        {objectActive ? (
                          <span aria-hidden className="size-1.5 shrink-0 rounded-full bg-accent" />
                        ) : null}
                        <span className="truncate">{row.object}</span>
                      </button>
                    </Tooltip>
                  ) : (
                    <span className="text-muted">—</span>
                  )}
                </td>
                <td className={tableCellClass}>
                  <div className="w-full truncate text-right tabular-nums">{row.idA === null ? '—' : formatNumber(row.idA)}</div>
                </td>
              </tr>
            );
          })}

          {paddingBottom > 0 ? (
            <tr aria-hidden>
              <td colSpan={6} className="h-0 p-0" style={{ height: paddingBottom }} />
            </tr>
          ) : null}
        </tbody>
      </table>
    </div>
  );
}

export function UnlinkedPaymentsPage() {
  usePageTitle('Платежи вне реестра договоров');

  const [params, setParams] = useSearchParams();
  const {
    contracts,
    contractsState,
    error: contractsError,
    related,
    meta,
    relatedState,
    relatedError,
    excludeCis,
    ensureRelated,
    reload,
  } = useQiurkData();

  const [localOplaty, setLocalOplaty] = useState<OplataRow[] | null>(null);
  const [localState, setLocalState] = useState<'idle' | 'loading' | 'ready' | 'error'>(() =>
    relatedState === 'idle' ? 'loading' : 'idle',
  );
  const [localError, setLocalError] = useState<string | null>(null);
  const [localReloadToken, setLocalReloadToken] = useState(0);

  useEffect(() => {
    if (relatedState !== 'idle') return;
    let active = true;
    fetchOplatyCached()
      .then((rows) => {
        if (!active) return;
        setLocalOplaty(rows);
        setLocalState('ready');
      })
      .catch((loadError: unknown) => {
        if (!active) return;
        setLocalError(errorMessage(loadError));
        setLocalState('error');
      });
    return () => {
      active = false;
    };
  }, [relatedState, localReloadToken]);

  const providerHasRelated = relatedState !== 'idle';
  const effectiveState = providerHasRelated ? relatedState : localState;
  const effectiveError = providerHasRelated ? relatedError : localError;
  const oplatyRows = providerHasRelated ? related.oplaty : localOplaty;

  const retry = () => {
    if (providerHasRelated) {
      void ensureRelated();
    } else {
      setLocalState('loading');
      setLocalError(null);
      setLocalReloadToken((value) => value + 1);
    }
  };

  const searchKey = params.toString();
  const urlState = useMemo(() => {
    const parsed = new URLSearchParams(searchKey);
    const rawGroup = parsed.get('group');
    const group: UnlinkedGroupMode =
      rawGroup && GROUP_MODES.has(rawGroup as UnlinkedGroupMode)
        ? (rawGroup as UnlinkedGroupMode)
        : 'none';
    const rawLink = parsed.get('link');
    const linkKind: UnlinkedLinkKind | '' =
      rawLink === 'noId' || rawLink === 'notFound' ? rawLink : '';
    return {
      objects: parsed.getAll('object').filter(Boolean),
      contractors: parsed.getAll('contractor').filter(Boolean),
      purposes: parsed.getAll('purpose').filter(Boolean),
      query: parsed.get('q') ?? '',
      linkKind,
      year: parsed.get('year') ?? '',
      group,
    };
  }, [searchKey]);
  const {
    objects: selectedObjects,
    contractors: selectedContractors,
    purposes: selectedPurposes,
    query,
    linkKind: selectedLink,
    year: selectedYear,
    group: groupMode,
  } = urlState;

  const [search, setSearch] = useState(query);
  const [searchTerm, setSearchTerm] = useState(query);
  const [syncedSearch, setSyncedSearch] = useState(query);

  if (query !== syncedSearch) {
    setSyncedSearch(query);
    setSearch(query);
    setSearchTerm(query);
  }

  useEffect(() => {
    if (search === searchTerm) return;
    const timer = window.setTimeout(() => setSearchTerm(search), 300);
    return () => window.clearTimeout(timer);
  }, [search, searchTerm]);

  const updateParams = (updater: (next: URLSearchParams) => void) => {
    setParams(
      (previous) => {
        const next = new URLSearchParams(previous);
        updater(next);
        return next;
      },
      { replace: true },
    );
  };

  useEffect(() => {
    if (searchTerm === query) return;
    updateParams((next) => {
      if (searchTerm) next.set('q', searchTerm);
      else next.delete('q');
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchTerm, query]);

  const registryIds = useMemo(
    () => new Set(contracts.map((row) => row.idA).filter((id): id is number => id !== null)),
    [contracts],
  );

  const unlinked = useMemo<UnlinkedPaymentRow[]>(() => {
    if (effectiveState !== 'ready' || !oplatyRows || contractsState !== 'ready') return [];
    let rows = oplatyRows.filter((row) => isUnlinkedPayment(row, registryIds));
    if (excludeCis) rows = excludeCisObjects(rows);
    return rows.map(toUnlinkedPaymentRow);
  }, [oplatyRows, effectiveState, contractsState, registryIds, excludeCis]);

  const contractorLabels = useMemo(
    () => buildCanonicalLabels(unlinked.map((row) => row.contractor)),
    [unlinked],
  );
  const objectLabels = useMemo(
    () => buildCanonicalLabels(unlinked.map((row) => row.object)),
    [unlinked],
  );
  const contractorOptions = useMemo(
    () => [...new Set(contractorLabels.values())].sort((a, b) => a.localeCompare(b, 'ru')),
    [contractorLabels],
  );
  const objectOptions = useMemo(
    () => [...new Set(objectLabels.values())].sort((a, b) => a.localeCompare(b, 'ru')),
    [objectLabels],
  );
  const purposeOptions = useMemo(
    () =>
      [...new Set(unlinked.map((row) => row.purpose).filter(Boolean))].sort((a, b) =>
        a.localeCompare(b, 'ru'),
      ),
    [unlinked],
  );
  const yearOptions = useMemo(
    () =>
      [...new Set(unlinked.map((row) => row.year).filter(Boolean))].sort((a, b) =>
        b.localeCompare(a),
      ),
    [unlinked],
  );

  const baseFiltered = useMemo(
    () =>
      filterUnlinkedRows(unlinked, {
        objects: selectedObjects,
        contractors: selectedContractors,
        purposes: selectedPurposes,
        search: searchTerm,
        linkKind: '',
        year: selectedYear,
      }),
    [unlinked, searchTerm, selectedObjects, selectedContractors, selectedPurposes, selectedYear],
  );
  const filtered = useMemo(
    () =>
      filterUnlinkedRows(unlinked, {
        objects: selectedObjects,
        contractors: selectedContractors,
        purposes: selectedPurposes,
        search: searchTerm,
        linkKind: selectedLink,
        year: selectedYear,
      }),
    [
      unlinked,
      searchTerm,
      selectedObjects,
      selectedContractors,
      selectedPurposes,
      selectedLink,
      selectedYear,
    ],
  );

  const sort = useSortState<UnlinkedSortKey>('date', true);
  const sorted = useMemo(() => sortUnlinkedRows(filtered, sort.sort), [filtered, sort.sort]);
  const sortedAll = useMemo(() => sortUnlinkedRows(unlinked, sort.sort), [unlinked, sort.sort]);
  const groups = useMemo(
    () =>
      groupMode === 'none'
        ? null
        : groupUnlinkedRows(sorted, groupMode, {
            contractor: contractorLabels,
            object: objectLabels,
          }),
    [sorted, groupMode, contractorLabels, objectLabels],
  );

  const [collapsedGroups, setCollapsedGroups] = useState<Set<string>>(() => new Set());
  const toggleGroup = (key: string) => {
    setCollapsedGroups((previous) => {
      const next = new Set(previous);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  };

  const stats = useMemo(() => {
    let totalSum = 0;
    const contractors = new Set<string>();
    const objects = new Set<string>();
    for (const row of filtered) {
      totalSum += row.amount ?? 0;
      if (row.contractorKey) contractors.add(row.contractorKey);
      if (row.objectKey) objects.add(row.objectKey);
    }
    return { totalSum, contractors: contractors.size, objects: objects.size };
  }, [filtered]);
  const linkStats = useMemo(() => summarizeUnlinkedLinks(baseFiltered), [baseFiltered]);

  const selectedContractorKeys = useMemo(
    () => new Set(selectedContractors.map(normalizeEntityKey).filter(Boolean)),
    [selectedContractors],
  );
  const selectedObjectKeys = useMemo(
    () => new Set(selectedObjects.map(normalizeEntityKey).filter(Boolean)),
    [selectedObjects],
  );

  const activeFiltersCount =
    selectedObjects.length +
    selectedContractors.length +
    selectedPurposes.length +
    (selectedLink ? 1 : 0) +
    (selectedYear ? 1 : 0) +
    (searchTerm.trim() ? 1 : 0);

  const setGroupMode = (mode: UnlinkedGroupMode) => {
    setCollapsedGroups(new Set());
    updateParams((next) => {
      if (mode === 'none') next.delete('group');
      else next.set('group', mode);
    });
  };

  const setLinkKind = (kind: UnlinkedLinkKind | '') => {
    updateParams((next) => {
      if (kind) next.set('link', kind);
      else next.delete('link');
    });
  };

  const toggleLinkKind = (kind: UnlinkedLinkKind) => {
    setLinkKind(selectedLink === kind ? '' : kind);
  };

  const setYear = (year: string) => {
    updateParams((next) => {
      if (year) next.set('year', year);
      else next.delete('year');
    });
  };

  const patchList = (param: string, values: string[]) =>
    updateParams((next) => {
      next.delete(param);
      for (const value of values) next.append(param, value);
    });

  const toggleValue = (param: string, values: string[], value: string) =>
    patchList(
      param,
      values.includes(value) ? values.filter((item) => item !== value) : [...values, value],
    );

  const toggleContractorKey = (key: string) => {
    if (!key) return;
    if (selectedContractorKeys.has(key)) {
      patchList(
        'contractor',
        selectedContractors.filter((value) => normalizeEntityKey(value) !== key),
      );
    } else {
      const label = contractorLabels.get(key) ?? key;
      patchList('contractor', [...selectedContractors, label]);
    }
  };

  const toggleObjectKey = (key: string) => {
    if (!key) return;
    if (selectedObjectKeys.has(key)) {
      patchList(
        'object',
        selectedObjects.filter((value) => normalizeEntityKey(value) !== key),
      );
    } else {
      const label = objectLabels.get(key) ?? key;
      patchList('object', [...selectedObjects, label]);
    }
  };

  const reset = () => {
    setSearch('');
    setSearchTerm('');
    updateParams((next) => {
      next.delete('object');
      next.delete('contractor');
      next.delete('purpose');
      next.delete('link');
      next.delete('year');
      next.delete('q');
    });
  };

  const loading =
    effectiveState === 'idle' ||
    effectiveState === 'loading' ||
    contractsState === 'loading';

  if (contractsState === 'error') {
    return (
      <div className="flex flex-col gap-6">
        <PageHeader title="Платежи вне реестра договоров" />
        <ErrorNotice
          title="Данные договоров недоступны"
          description={contractsError ?? undefined}
          action={
            <Button size="sm" onClick={reload}>
              Повторить
            </Button>
          }
        />
      </div>
    );
  }

  if (effectiveState === 'error') {
    return (
      <div className="flex flex-col gap-6">
        <PageHeader title="Платежи вне реестра договоров" />
        <ErrorNotice
          title="Данные оплат недоступны"
          description={effectiveError ?? undefined}
          action={
            <Button size="sm" onClick={retry}>
              Повторить
            </Button>
          }
        />
      </div>
    );
  }

  const buildExportMeta = (options: ExportRequestOptions): ExportMeta => {
    const note = excludeCis ? 'Города CIS исключены из выгрузки' : undefined;
    const source = options.scope === 'all' ? unlinked : filtered;
    const contractorsSet = new Set<string>();
    const objectsSet = new Set<string>();
    for (const row of source) {
      if (row.contractorKey) contractorsSet.add(row.contractorKey);
      if (row.objectKey) objectsSet.add(row.objectKey);
    }
    const stats = [
      { label: 'Платежей, шт.', value: formatNumber(source.length) },
      { label: 'Подрядчиков, шт.', value: formatNumber(contractorsSet.size) },
      { label: 'Объектов, шт.', value: formatNumber(objectsSet.size) },
    ];
    const context = collectExportContext(source);
    if (options.scope === 'all') {
      return {
        title: 'Платежи вне реестра договоров',
        subtitle: 'Все платежи (без фильтров)',
        sourceDate: meta?.exportedAt,
        note,
        stats,
        context,
      };
    }
    const applied: string[] = [];
    if (searchTerm.trim()) applied.push(`Поиск: «${searchTerm.trim()}»`);
    if (selectedObjects.length > 0) applied.push(`Объект: ${selectedObjects.join(', ')}`);
    if (selectedContractors.length > 0) {
      applied.push(`Подрядчик: ${selectedContractors.join(', ')}`);
    }
    if (selectedPurposes.length > 0) applied.push(`Назначение: ${selectedPurposes.join(', ')}`);
    if (selectedLink) applied.push(`Привязка: ${UNLINKED_LINK_LABELS[selectedLink]}`);
    if (selectedYear) applied.push(`Год: ${selectedYear}`);
    if (groupMode !== 'none') {
      const groupLabel =
        UNLINKED_GROUP_OPTIONS.find((option) => option.value === groupMode)?.label ?? groupMode;
      applied.push(`Группировка: ${groupLabel}`);
    }
    return {
      title: 'Платежи вне реестра договоров',
      subtitle: 'Текущая выборка',
      sourceDate: meta?.exportedAt,
      filters: applied,
      note,
      stats,
      context,
    };
  };

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Платежи вне реестра договоров"
        actions={
          <>
            <Badge tone="accent" className="h-7 px-3 text-xs">
              {formatNumber(filtered.length)} платежей
            </Badge>
            <ExportActions
              defaultFileName={defaultExportName('Платежи_вне_реестра')}
              disabled={loading}
              availableScopes={['filtered', 'all']}
              getMeta={buildExportMeta}
              getSheets={({ scope }) => [
                {
                  name: 'Платежи вне реестра',
                  countLabel: 'Платежей',
                  columns: [
                    { header: 'Дата', format: 'date' },
                    { header: 'Сумма', format: 'money' },
                    { header: 'Назначение' },
                    { header: 'Подрядчик' },
                    { header: 'Объект', noWrap: true },
                    { header: 'ID A' },
                    { header: 'Привязка' },
                  ],
                  rows: (scope === 'all' ? sortedAll : sorted).map((row) => [
                    row.date,
                    row.amount,
                    row.purpose,
                    row.contractor,
                    row.object,
                    row.idA ?? '',
                    UNLINKED_LINK_LABELS[row.linkKind],
                  ]),
                },
              ]}
            />
          </>
        }
      />

      <div className="grid grid-cols-1 items-stretch gap-3 sm:grid-cols-3 xl:grid-cols-5">
        <StatCard
          label="Сумма"
          value={formatMoneyCompact(stats.totalSum)}
          valueTitle={formatMoney(stats.totalSum)}
          hint={loading ? '…' : `${formatNumber(filtered.length)} платежей`}
          icon={Banknote}
          tone="accent"
          loading={loading}
        />
        <LinkKindTile
          kind="noId"
          active={selectedLink === 'noId'}
          count={linkStats.noId.count}
          sum={linkStats.noId.sum}
          loading={loading}
          onClick={() => toggleLinkKind('noId')}
        />
        <LinkKindTile
          kind="notFound"
          active={selectedLink === 'notFound'}
          count={linkStats.notFound.count}
          sum={linkStats.notFound.sum}
          loading={loading}
          onClick={() => toggleLinkKind('notFound')}
        />
        <MultiSelect
          tile={{
            icon: Users,
            label: 'Подрядчики',
            tone: 'bg-surface-2 text-muted',
            value: loading ? '…' : formatNumber(stats.contractors),
          }}
          options={contractorOptions}
          selected={selectedContractors}
          onChange={(values) => patchList('contractor', values)}
          placeholder="Все подрядчики"
          searchPlaceholder="Поиск подрядчика…"
        />
        <MultiSelect
          tile={{
            icon: MapPin,
            label: 'Объекты',
            tone: 'bg-surface-2 text-muted',
            value: loading ? '…' : formatNumber(stats.objects),
          }}
          options={objectOptions}
          selected={selectedObjects}
          onChange={(values) => patchList('object', values)}
          placeholder="Все объекты"
          searchPlaceholder="Поиск объекта…"
        />
      </div>

      <CardContainer
        loading={loading}
        filteredCount={filtered.length}
        totalCount={unlinked.length}
        activeFiltersCount={activeFiltersCount}
        search={search}
        setSearch={setSearch}
        purposeOptions={purposeOptions}
        selectedObjects={selectedObjects}
        selectedContractors={selectedContractors}
        selectedPurposes={selectedPurposes}
        selectedLink={selectedLink}
        selectedYear={selectedYear}
        yearOptions={yearOptions}
        groupMode={groupMode}
        onLinkChange={setLinkKind}
        onYearChange={setYear}
        onGroupChange={setGroupMode}
        patchList={patchList}
        toggleValue={toggleValue}
        reset={reset}
      >
        {sorted.length === 0 ? (
          <EmptyState
            title="Платежей не найдено"
            description="Измените фильтры или сбросьте их — в реестре есть платежи без idA по другим объектам и подрядчикам."
          />
        ) : (
          <UnlinkedPaymentsTable
            rows={sorted}
            groups={groups}
            collapsedGroups={collapsedGroups}
            onToggleGroup={toggleGroup}
            sort={sort.sort}
            onSort={sort.toggle}
            selectedObjectKeys={selectedObjectKeys}
            selectedContractorKeys={selectedContractorKeys}
            onToggleObject={toggleObjectKey}
            onToggleContractor={toggleContractorKey}
          />
        )}
      </CardContainer>
    </div>
  );
}

function LinkKindTile({
  kind,
  active,
  count,
  sum,
  loading,
  onClick,
}: {
  kind: UnlinkedLinkKind;
  active: boolean;
  count: number;
  sum: number;
  loading: boolean;
  onClick: () => void;
}) {
  const Icon = kind === 'noId' ? Unlink : FileWarning;
  const label = UNLINKED_LINK_LABELS[kind];
  const tooltip = `${UNLINKED_LINK_DESCRIPTIONS[kind]} · ${formatMoney(sum)}`;

  return (
    <Tooltip content={tooltip}>
      <button
        type="button"
        aria-pressed={active}
        aria-label={`${label}: ${formatNumber(count)} платежей, ${formatMoney(sum)}`}
        onClick={onClick}
        className={cn(
          tileInteractiveClass,
          active && 'border-accent/50 bg-accent-soft/30',
        )}
      >
        <span
          className={cn(
            tileIconClass,
            kind === 'noId' ? 'bg-warning-soft text-warning' : 'bg-info-soft text-info',
          )}
        >
          <Icon size={15} className="sm:hidden" />
          <Icon size={16} className="hidden sm:block" />
        </span>
        <span className={tileContentClass}>
          <span className={tileLabelRowClass}>
            <span className={cn(tileLabelClass, 'min-w-0 flex-1')}>{label}</span>
            {active ? (
              <span aria-hidden className="size-1.5 shrink-0 rounded-full bg-accent" />
            ) : null}
          </span>
          <span className={tileValueClass}>{loading ? '…' : formatMoneyCompact(sum)}</span>
          <span className={tileHintClass}>
            {loading ? '\u00A0' : `${formatNumber(count)} платежей`}
          </span>
        </span>
      </button>
    </Tooltip>
  );
}

function CardContainer({
  loading,
  filteredCount,
  totalCount,
  activeFiltersCount,
  search,
  setSearch,
  purposeOptions,
  selectedObjects,
  selectedContractors,
  selectedPurposes,
  selectedLink,
  selectedYear,
  yearOptions,
  groupMode,
  onLinkChange,
  onYearChange,
  onGroupChange,
  patchList,
  toggleValue,
  reset,
  children,
}: {
  loading: boolean;
  filteredCount: number;
  totalCount: number;
  activeFiltersCount: number;
  search: string;
  setSearch: (value: string) => void;
  purposeOptions: string[];
  selectedObjects: string[];
  selectedContractors: string[];
  selectedPurposes: string[];
  selectedLink: UnlinkedLinkKind | '';
  selectedYear: string;
  yearOptions: string[];
  groupMode: UnlinkedGroupMode;
  onLinkChange: (value: UnlinkedLinkKind | '') => void;
  onYearChange: (value: string) => void;
  onGroupChange: (value: UnlinkedGroupMode) => void;
  patchList: (param: string, values: string[]) => void;
  toggleValue: (param: string, values: string[], value: string) => void;
  reset: () => void;
  children: ReactNode;
}) {
  const linkOptions = [
    { value: '', label: 'Все привязки' },
    { value: 'noId', label: UNLINKED_LINK_LABELS.noId },
    { value: 'notFound', label: UNLINKED_LINK_LABELS.notFound },
  ];
  const yearSelectOptions = [
    { value: '', label: 'Все годы' },
    ...yearOptions.map((year) => ({ value: year, label: year })),
  ];

  return (
    <div className="overflow-hidden rounded-card border border-line bg-surface shadow-card">
      <div className="border-b border-line bg-surface px-4 py-3 sm:px-5">
        <div className="flex flex-col gap-2.5">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-[minmax(200px,1.4fr)_minmax(150px,0.9fr)_minmax(150px,0.8fr)_minmax(96px,0.5fr)_minmax(175px,1fr)_auto] xl:items-end">
            <FilterField label="Поиск" icon={Search}>
              <TextInput
                type="search"
                aria-label="Поиск по платежам вне реестра"
                icon={<Search size={16} />}
                placeholder=""
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                trailing={
                  search ? (
                    <button
                      type="button"
                      aria-label="Очистить поиск"
                      onClick={() => setSearch('')}
                      className="grid size-7 place-items-center rounded-lg text-muted transition-colors hover:bg-surface-2 hover:text-ink"
                    >
                      <X size={14} />
                    </button>
                  ) : null
                }
              />
            </FilterField>

            <FilterSelect
              label="Назначение"
              placeholder="Все назначения"
              searchPlaceholder="Поиск назначения…"
              options={purposeOptions}
              selected={selectedPurposes}
              onChange={(values) => patchList('purpose', values)}
            />

            <FilterSingleSelect
              label="Привязка"
              icon={Link2}
              value={selectedLink}
              options={linkOptions}
              onChange={(value) => onLinkChange(value as UnlinkedLinkKind | '')}
            />

            <FilterSingleSelect
              label="Год"
              icon={Calendar}
              value={selectedYear}
              options={yearSelectOptions}
              onChange={onYearChange}
            />

            <FilterSingleSelect
              label="Группировка"
              icon={Layers}
              value={groupMode}
              options={UNLINKED_GROUP_OPTIONS}
              onChange={(value) => onGroupChange(value as UnlinkedGroupMode)}
            />

            <FilterResetButton count={activeFiltersCount} onClick={reset} />
          </div>

          {activeFiltersCount > 0 ? (
            <div className="flex flex-wrap items-center gap-1.5 border-t border-line/70 pt-2.5">
              <span className="mr-1 text-meta font-semibold uppercase tracking-label text-muted">
                Применено
              </span>
              {selectedObjects.map((value) => (
                <FilterChip
                  key={`object:${value}`}
                  label={`Объект: ${value}`}
                  onRemove={() => toggleValue('object', selectedObjects, value)}
                />
              ))}
              {selectedContractors.map((value) => (
                <FilterChip
                  key={`contractor:${value}`}
                  label={`Подрядчик: ${value}`}
                  onRemove={() => toggleValue('contractor', selectedContractors, value)}
                />
              ))}
              {selectedPurposes.map((value) => (
                <FilterChip
                  key={`purpose:${value}`}
                  label={`Назначение: ${value}`}
                  onRemove={() => toggleValue('purpose', selectedPurposes, value)}
                />
              ))}
              {selectedLink ? (
                <FilterChip
                  key={`link:${selectedLink}`}
                  label={`Привязка: ${UNLINKED_LINK_LABELS[selectedLink]}`}
                  onRemove={() => onLinkChange('')}
                />
              ) : null}
              {selectedYear ? (
                <FilterChip
                  key={`year:${selectedYear}`}
                  label={`Год: ${selectedYear}`}
                  onRemove={() => onYearChange('')}
                />
              ) : null}
            </div>
          ) : null}
        </div>
      </div>

      {loading ? (
        <div className="space-y-3 p-5">
          {Array.from({ length: 6 }).map((_, index) => (
            <Skeleton key={index} className="h-10 w-full" />
          ))}
        </div>
      ) : (
        children
      )}

      <TableFooter
        shown={filteredCount}
        total={totalCount}
        noun="платежей"
        hint={
          groupMode !== 'none'
            ? 'Клик по строке группы — свернуть или развернуть. Клик по подрядчику или объекту — фильтр.'
            : 'Клик по названию подрядчика или объекта — фильтр по этому значению.'
        }
      />
    </div>
  );
}

function FilterSingleSelect({
  label,
  icon,
  value,
  options,
  onChange,
}: {
  label: string;
  icon: typeof Link2;
  value: string;
  options: ReadonlyArray<{ value: string; label: string }>;
  onChange: (value: string) => void;
}) {
  return (
    <FilterField label={label} icon={icon}>
      <Select value={value} onChange={(event) => onChange(event.target.value)}>
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </Select>
    </FilterField>
  );
}

function FilterSelect({
  label,
  placeholder,
  searchPlaceholder,
  options,
  selected,
  onChange,
}: {
  label: string;
  placeholder: string;
  searchPlaceholder: string;
  options: string[];
  selected: string[];
  onChange: (values: string[]) => void;
}) {
  return (
    <FilterField label={label} icon={Tag}>
      <MultiSelect
        options={options}
        selected={selected}
        onChange={onChange}
        placeholder={placeholder}
        searchPlaceholder={searchPlaceholder}
      />
    </FilterField>
  );
}



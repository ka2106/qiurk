import { useEffect, useMemo, useRef, useState } from 'react';
import {
  createColumnHelper,
  createSortedRowModel,
  flexRender,
  rowSortingFeature,
  sortFn_alphanumeric,
  sortFn_basic,
  sortFn_datetime,
  sortFn_text,
  tableFeatures,
  useTable,
  type SortingState,
} from '@tanstack/react-table';
import { Building2, ChevronDown, ChevronRight, ChevronUp, MapPin, MousePointerClick } from 'lucide-react';
import { useVirtualizer } from '@tanstack/react-virtual';
import type { TableSettings } from '../../hooks/useTableSettings';
import type { DogovorRow } from '../../types/qiurk';
import { cn } from '../../lib/cn';
import { formatDate, formatMoney, formatNumber } from '../../lib/format';
import { extractLinks, stripLinks } from '../../lib/links';
import { EmptyState } from '../ui/Feedback';
import { Tooltip } from '../ui/Tooltip';

const features = tableFeatures({
  rowSortingFeature,
  sortedRowModel: createSortedRowModel(),
  sortFns: {
    alphanumeric: sortFn_alphanumeric,
    basic: sortFn_basic,
    datetime: sortFn_datetime,
    text: sortFn_text,
  },
});

type ContractTableRow = DogovorRow & { closed: number; toClose: number };

const columnHelper = createColumnHelper<typeof features, ContractTableRow>();

const numericColumns = new Set(['cost', 'paid', 'closed', 'toClose']);

function createColumns(
  onOpen: (idA: number, idH: number) => void,
  onOpenObject: (value: string) => void,
  onOpenContractor: (value: string) => void,
  onToggleObjectFilter: (value: string) => void,
  onToggleContractorFilter: (value: string) => void,
  selectedObjects: string[],
  selectedContractors: string[],
) {
  return columnHelper.columns([
    columnHelper.accessor('idA', {
      header: 'ID A',
      sortFn: 'basic',
      sortDescFirst: false,
      cell: (info) => {
        const row = info.row.original;
        return (
          <Tooltip content="Открыть карточку договора">
            <button
              type="button"
              aria-label={`Открыть карточку договора ${row.idA}`}
              onClick={(event) => {
                event.stopPropagation();
                onOpen(row.idA, row.idH);
              }}
              onKeyDown={(event) => event.stopPropagation()}
              className="inline-flex items-center rounded-md border border-line/70 bg-surface-2/80 px-1.5 py-0.5 font-mono text-[11px] font-medium tabular-nums text-muted transition-colors hover:border-accent/50 hover:bg-accent-soft hover:text-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/40"
            >
              {info.getValue()}
            </button>
          </Tooltip>
        );
      },
    }),
    columnHelper.accessor('object', {
      header: 'Объект',
      cell: (info) => {
        const value = info.getValue();
        if (!value) return <span className="text-muted">—</span>;
        const activeFilter = selectedObjects.includes(value);
        return (
          <div className="flex min-w-0 items-center gap-1">
            <Tooltip
              content={
                activeFilter
                  ? `Снять фильтр по объекту: ${value}`
                  : `Фильтровать по объекту: ${value}`
              }
            >
              <button
                type="button"
                aria-pressed={activeFilter}
                aria-label={
                  activeFilter
                    ? `Убрать фильтр по объекту: ${value}`
                    : `Фильтровать по объекту: ${value}`
                }
                onClick={(event) => {
                  event.stopPropagation();
                  onToggleObjectFilter(value);
                }}
                onKeyDown={(event) => event.stopPropagation()}
                className={cn(
                  'inline-flex min-w-0 flex-1 items-center gap-1.5 text-left text-[12px] font-semibold transition-colors hover:text-accent',
                  activeFilter ? 'text-accent' : 'text-ink',
                )}
              >
                {activeFilter ? (
                  <span aria-hidden className="size-1.5 shrink-0 rounded-full bg-accent" />
                ) : null}
                <span className="truncate">{value}</span>
              </button>
            </Tooltip>
            <Tooltip content="Карточка объекта">
              <button
                type="button"
                aria-label={`Открыть карточку объекта: ${value}`}
                onClick={(event) => {
                  event.stopPropagation();
                  onOpenObject(value);
                }}
                onKeyDown={(event) => event.stopPropagation()}
                className="grid size-6 shrink-0 place-items-center rounded-lg text-muted transition-colors hover:bg-accent-soft hover:text-accent focus-visible:ring-2 focus-visible:ring-accent/40"
              >
                <MapPin size={13} />
              </button>
            </Tooltip>
          </div>
        );
      },
    }),
    columnHelper.accessor('work', {
      header: 'Работа',
      cell: (info) => (
        <div className="truncate text-[12px] leading-5 text-ink-soft">
          {info.getValue() || '—'}
        </div>
      ),
    }),
    columnHelper.accessor('contractor', {
      header: 'Подрядчик',
      cell: (info) => {
        const value = info.getValue();
        if (!value) return <span className="text-muted">—</span>;
        const activeFilter = selectedContractors.includes(value);
        return (
          <div className="flex min-w-0 items-center gap-1">
            <Tooltip
              content={
                activeFilter
                  ? `Снять фильтр по подрядчику: ${value}`
                  : `Фильтровать по подрядчику: ${value}`
              }
            >
              <button
                type="button"
                aria-pressed={activeFilter}
                aria-label={
                  activeFilter
                    ? `Убрать фильтр по подрядчику: ${value}`
                    : `Фильтровать по подрядчику: ${value}`
                }
                onClick={(event) => {
                  event.stopPropagation();
                  onToggleContractorFilter(value);
                }}
                onKeyDown={(event) => event.stopPropagation()}
                className={cn(
                  'inline-flex min-w-0 flex-1 items-center gap-1.5 text-left text-[12px] leading-5 transition-colors hover:text-accent',
                  activeFilter ? 'text-accent' : 'text-ink-soft',
                )}
              >
                {activeFilter ? (
                  <span aria-hidden className="size-1.5 shrink-0 rounded-full bg-accent" />
                ) : null}
                <span className="truncate">{value}</span>
              </button>
            </Tooltip>
            <Tooltip content="Карточка подрядчика">
              <button
                type="button"
                aria-label={`Открыть карточку подрядчика: ${value}`}
                onClick={(event) => {
                  event.stopPropagation();
                  onOpenContractor(value);
                }}
                onKeyDown={(event) => event.stopPropagation()}
                className="grid size-6 shrink-0 place-items-center rounded-lg text-muted transition-colors hover:bg-accent-soft hover:text-accent focus-visible:ring-2 focus-visible:ring-accent/40"
              >
                <Building2 size={13} />
              </button>
            </Tooltip>
          </div>
        );
      },
    }),
    columnHelper.accessor('contract', {
      header: 'Договор',
      cell: (info) => {
        const value = info.getValue();
        const url = info.row.original.contractUrl;
        if (url) {
          const label = stripLinks(value) || value || url;
          return (
            <a
              href={url}
              target="_blank"
              rel="noopener noreferrer"
              onClick={(event) => event.stopPropagation()}
              onKeyDown={(event) => event.stopPropagation()}
              className="block truncate text-[12px] font-medium text-accent underline decoration-accent/35 underline-offset-2 transition-colors hover:text-accent-hover hover:decoration-accent"
            >
              {label}
            </a>
          );
        }
        if (!value) return <span className="text-muted">—</span>;

        const links = extractLinks(value);
        if (links.length === 0) {
          return <div className="truncate text-[12px] text-ink-soft">{value}</div>;
        }

        const text = stripLinks(value);

        return (
          <div className="min-w-0">
            {text ? <div className="truncate text-[12px] text-ink-soft">{text}</div> : null}
            <div className="flex flex-wrap gap-x-2">
              {links.map((url, index) => (
                <Tooltip key={`${url}-${index}`} content="Открыть ссылку в новой вкладке">
                  <a
                    href={url}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={(event) => event.stopPropagation()}
                    onKeyDown={(event) => event.stopPropagation()}
                    className="text-[11px] font-medium text-accent underline decoration-accent/40 underline-offset-2 transition-colors hover:decoration-accent"
                  >
                    Ссылка{links.length > 1 ? ` ${index + 1}` : ''}
                  </a>
                </Tooltip>
              ))}
            </div>
          </div>
        );
      },
    }),
    columnHelper.accessor('date', {
      header: 'Дата',
      sortFn: 'datetime',
      sortDescFirst: true,
      cell: (info) => (
        <span className="whitespace-nowrap text-[12px] tabular-nums text-ink-soft">
          {formatDate(info.getValue())}
        </span>
      ),
    }),
    columnHelper.accessor('cost', {
      header: 'Стоимость',
      sortFn: 'basic',
      sortDescFirst: true,
      cell: (info) => (
        <span className="whitespace-nowrap text-[12px] font-semibold tabular-nums text-ink">
          {formatMoney(info.getValue())}
        </span>
      ),
    }),
    columnHelper.accessor('paid', {
      header: 'Оплачено',
      sortFn: 'basic',
      sortDescFirst: true,
      cell: (info) => {
        const paid = info.getValue();
        const cost = info.row.original.cost;
        const overspent = paid !== null && cost !== null && paid > cost;

        return (
          <Tooltip content={overspent ? 'Оплачено больше стоимости договора' : ''}>
            <span
              className={cn(
                'whitespace-nowrap text-[12px] tabular-nums',
                overspent ? 'font-semibold text-warning' : 'text-ink-soft',
              )}
            >
              {formatMoney(paid)}
            </span>
          </Tooltip>
        );
      },
    }),
    columnHelper.accessor('closed', {
      header: 'Закрыто',
      sortFn: 'basic',
      sortDescFirst: true,
      cell: (info) => (
        <span className="whitespace-nowrap text-[12px] tabular-nums text-ink-soft">
          {formatMoney(info.getValue())}
        </span>
      ),
    }),
    columnHelper.accessor('toClose', {
      header: 'Дебиторка',
      sortFn: 'basic',
      sortDescFirst: true,
      cell: (info) => {
        const value = info.getValue();
        return (
          <Tooltip content={value < 0 ? 'Закрыто больше, чем оплачено' : ''}>
            <span
              className={cn(
                'whitespace-nowrap text-[12px] tabular-nums',
                value < 0 ? 'font-semibold text-danger' : 'text-ink-soft',
              )}
            >
              {formatMoney(value)}
            </span>
          </Tooltip>
        );
      },
    }),
    columnHelper.display({
      id: 'open',
      header: '',
      cell: (info) => {
        const row = info.row.original;
        return (
          <Tooltip content="Открыть карточку договора">
            <button
              type="button"
              aria-label={`Открыть договор ${row.contract || row.idA}`}
              onClick={(event) => {
                event.stopPropagation();
                onOpen(row.idA, row.idH);
              }}
              className="mx-auto grid size-7 place-items-center rounded-lg border border-line bg-surface-2/70 text-muted shadow-sm transition-all duration-150 hover:border-accent/50 hover:bg-accent-soft hover:text-accent focus-visible:ring-2 focus-visible:ring-accent/40 group-hover:border-accent/40 group-hover:bg-accent-soft group-hover:text-accent"
            >
              <ChevronRight
                size={15}
                className="transition-transform duration-150 group-hover:translate-x-0.5"
              />
            </button>
          </Tooltip>
        );
      },
    }),
  ]);
}

const COLUMN_WIDTHS: Record<string, number> = {
  idA: 72,
  object: 116,
  work: 136,
  contractor: 156,
  contract: 170,
  date: 82,
  cost: 128,
  paid: 128,
  closed: 128,
  toClose: 128,
  open: 40,
};

function SortIcon({ direction }: { direction: false | 'asc' | 'desc' }) {
  if (direction === 'asc') return <ChevronUp size={14} className="shrink-0" />;
  if (direction === 'desc') return <ChevronDown size={14} className="shrink-0" />;
  return null;
}

export interface ContractsTableProps {
  rows: DogovorRow[];
  total: number;
  closedByIdA: ReadonlyMap<number, number>;
  selectedRowId?: number;
  selectedObjects: string[];
  selectedContractors: string[];
  onOpen: (idA: number, idH: number) => void;
  onOpenObject: (value: string) => void;
  onOpenContractor: (value: string) => void;
  onToggleObjectFilter: (value: string) => void;
  onToggleContractorFilter: (value: string) => void;
  settings: TableSettings;
}

export function ContractsTable({
  rows,
  total,
  closedByIdA,
  selectedRowId,
  selectedObjects,
  selectedContractors,
  onOpen,
  onOpenObject,
  onOpenContractor,
  onToggleObjectFilter,
  onToggleContractorFilter,
  settings,
}: ContractsTableProps) {
  const scrollRef = useRef<HTMLDivElement>(null);
  const [sorting, setSorting] = useState<SortingState>([{ id: 'date', desc: true }]);
  const { density, hiddenColumns } = settings;
  const rowHeight = density === 'compact' ? 44 : 54;

  const columns = useMemo(() => {
    const order = [
      'object',
      'contractor',
      'work',
      'contract',
      'date',
      'cost',
      'paid',
      'closed',
      'toClose',
      'idA',
      'open',
    ];
    const getId = (column: unknown) => {
      const def = column as { id?: string; accessorKey?: unknown };
      return def.id ?? (typeof def.accessorKey === 'string' ? def.accessorKey : undefined);
    };
    return createColumns(
      onOpen,
      onOpenObject,
      onOpenContractor,
      onToggleObjectFilter,
      onToggleContractorFilter,
      selectedObjects,
      selectedContractors,
    )
      .filter((column) => {
        const columnId = getId(column);
        return !columnId || !hiddenColumns.has(columnId);
      })
      .sort((a, b) => {
        const indexA = order.indexOf(getId(a) ?? '');
        const indexB = order.indexOf(getId(b) ?? '');
        return (indexA === -1 ? 99 : indexA) - (indexB === -1 ? 99 : indexB);
      });
  },
    [
      onOpen,
      onOpenObject,
      onOpenContractor,
      onToggleObjectFilter,
      onToggleContractorFilter,
      selectedObjects,
      selectedContractors,
      hiddenColumns,
    ],
  );

  const minTableWidth = columns.reduce((sum, column) => {
    const def = column as { id?: string; accessorKey?: unknown };
    const columnId = def.id ?? (typeof def.accessorKey === 'string' ? def.accessorKey : undefined);
    return sum + (columnId ? (COLUMN_WIDTHS[columnId] ?? 100) : 100);
  }, 0);

  const tableData = useMemo<ContractTableRow[]>(
    () =>
      rows.map((row) => {
        const closed = closedByIdA.get(row.idA) ?? 0;
        return { ...row, closed, toClose: (row.paid ?? 0) - closed };
      }),
    [rows, closedByIdA],
  );

  const table = useTable({
    data: tableData,
    columns,
    features,
    state: { sorting },
    onSortingChange: setSorting,
  });

  const tableRows = table.getRowModel().rows;

  // TanStack Virtual несовместим с React Compiler; компонент сознательно не мемоизируется.
  // eslint-disable-next-line react-hooks/incompatible-library
  const virtualizer = useVirtualizer({
    count: tableRows.length,
    getScrollElement: () => scrollRef.current,
    estimateSize: () => rowHeight,
    overscan: 14,
  });

  useEffect(() => {
    virtualizer.measure();
  }, [rowHeight, virtualizer, columns]);

  const virtualRows = virtualizer.getVirtualItems();
  const paddingTop = virtualRows.length > 0 ? virtualRows[0].start : 0;
  const paddingBottom =
    virtualRows.length > 0
      ? virtualizer.getTotalSize() - virtualRows[virtualRows.length - 1].end
      : 0;

  const headerGroup = table.getHeaderGroups()[0];

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line bg-surface px-4 py-2 text-[11px] text-muted sm:px-5">
        <span className="inline-flex items-center gap-1.5">
          <MousePointerClick size={13} className="shrink-0 text-accent/80" />
          Клик по строке открывает карточку договора
        </span>
        <span className="hidden md:inline">
          Клик по объекту или подрядчику — фильтр · иконка рядом — карточка · сортировка — по
          заголовку столбца
        </span>
      </div>

      <div className="relative">
        <div
          ref={scrollRef}
          role="region"
          aria-label="Реестр договоров"
          tabIndex={0}
          className="table-scroll h-[min(68vh,760px)] min-h-[420px] overflow-auto overscroll-contain bg-surface outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-accent/30"
        >
          <table
            className="w-full table-fixed border-separate border-spacing-0"
            style={{ minWidth: Math.max(320, minTableWidth) }}
          >
            <caption className="sr-only">Реестр договоров</caption>
            <colgroup>
              {headerGroup?.headers.map((header) => (
                <col key={header.id} style={{ width: COLUMN_WIDTHS[header.column.id] }} />
              ))}
            </colgroup>
            <thead>
              <tr>
                {headerGroup?.headers.map((header) => {
                  const sorted = header.column.getIsSorted();
                  const numeric = numericColumns.has(header.column.id);
                  const canSort = header.column.getCanSort();

                  return (
                    <th
                      key={header.id}
                      scope="col"
                      aria-sort={
                        !canSort
                          ? undefined
                          : sorted === 'asc'
                            ? 'ascending'
                            : sorted === 'desc'
                              ? 'descending'
                              : 'none'
                      }
                      className={cn(
                        'sticky top-0 z-20 h-11 border-b border-line bg-surface/95 px-2.5 backdrop-blur-md',
                        'shadow-[0_8px_16px_-16px_rgb(13_20_36_/_30%)]',
                        numeric && 'text-right',
                      )}
                    >
                      {header.isPlaceholder ? null : canSort ? (
                        <button
                          type="button"
                          onClick={header.column.getToggleSortingHandler()}
                          className={cn(
                            'group/th flex h-11 w-full items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.07em] transition-colors',
                            numeric && 'justify-end',
                            sorted ? 'text-accent' : 'text-muted hover:text-ink',
                          )}
                        >
                          {flexRender(header.column.columnDef.header, header.getContext())}
                          <SortIcon direction={sorted} />
                        </button>
                      ) : (
                        <span className="block text-[11px] font-semibold uppercase tracking-[0.07em] text-muted">
                          {flexRender(header.column.columnDef.header, header.getContext())}
                        </span>
                      )}
                    </th>
                  );
                })}
              </tr>
            </thead>
            <tbody>
              {paddingTop > 0 ? (
                <tr aria-hidden>
                  <td
                    colSpan={headerGroup?.headers.length ?? 1}
                    className="h-0 p-0"
                    style={{ height: paddingTop }}
                  />
                </tr>
              ) : null}

              {virtualRows.map((virtualRow) => {
                const row = tableRows[virtualRow.index];
                const selected = selectedRowId === row.original.idH;

                return (
                  <tr
                    key={row.id}
                    tabIndex={0}
                    style={{ height: rowHeight }}
                    onClick={() => onOpen(row.original.idA, row.original.idH)}
                    onKeyDown={(event) => {
                      if (event.target !== event.currentTarget) return;
                      if (event.key === 'Enter' || event.key === ' ') {
                        event.preventDefault();
                        onOpen(row.original.idA, row.original.idH);
                      }
                    }}
                    className={cn(
                      'group cursor-pointer outline-none transition-colors duration-150 focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-accent/40',
                      row.index % 2 === 1 && 'bg-surface-2/25',
                      'hover:bg-accent-soft/45',
                      selected && 'bg-accent-soft/70 hover:bg-accent-soft/70',
                    )}
                  >
                    {row.getAllCells().map((cell) => {
                      const numeric = numericColumns.has(cell.column.id);
                      const isFirstCell = cell.column.id === 'idA';

                      return (
                        <td
                          key={cell.id}
                          className={cn(
                            'overflow-hidden border-b border-line/55 px-2.5 align-middle transition-colors',
                            numeric && 'whitespace-nowrap text-right',
                            isFirstCell && selected && 'shadow-[inset_3px_0_0_0_var(--c-accent)]',
                          )}
                        >
                          {flexRender(cell.column.columnDef.cell, cell.getContext())}
                        </td>
                      );
                    })}
                  </tr>
                );
              })}

              {paddingBottom > 0 ? (
                <tr aria-hidden>
                  <td
                    colSpan={headerGroup?.headers.length ?? 1}
                    className="h-0 p-0"
                    style={{ height: paddingBottom }}
                  />
                </tr>
              ) : null}
            </tbody>
          </table>
        </div>

        {rows.length === 0 ? (
          <div className="absolute inset-x-0 bottom-0 top-11 grid place-items-center bg-surface/85 backdrop-blur-sm">
            <EmptyState
              title="Ничего не найдено"
              description="Измените запрос или сбросьте фильтры — в реестре есть данные по другим объектам и статусам."
            />
          </div>
        ) : null}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line bg-surface-2/35 px-4 py-2.5 text-[11px] text-muted sm:px-5">
        <span className="inline-flex items-center gap-1.5">
          <span className="rounded-full bg-surface-2 px-2 py-0.5 font-semibold tabular-nums text-ink">
            {formatNumber(rows.length)}
          </span>
          строк из {formatNumber(total)}
          <span className="hidden lg:inline"> · прокрутка колесом или трекпадом</span>
        </span>

      </div>
    </div>
  );
}

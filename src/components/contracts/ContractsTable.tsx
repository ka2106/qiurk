import { useRef, useState } from 'react';
import {
  createColumnHelper,
  createSortedRowModel,
  flexRender,
  rowSortingFeature,
  sortFn_alphanumeric,
  sortFn_basic,
  sortFn_datetime,
  tableFeatures,
  useTable,
  type SortingState,
} from '@tanstack/react-table';
import { ArrowDown, ArrowUp, ArrowUpDown, ChevronRight } from 'lucide-react';
import { useVirtualizer } from '@tanstack/react-virtual';
import type { DogovorRow } from '../../types/qiurk';
import { cn } from '../../lib/cn';
import { formatDate, formatMoney, formatNumber } from '../../lib/format';
import { statusLabel, statusTone } from '../../lib/status';
import { Badge } from '../ui/Badge';
import { EmptyState } from '../ui/Feedback';

const features = tableFeatures({
  rowSortingFeature,
  sortedRowModel: createSortedRowModel(),
  sortFns: {
    alphanumeric: sortFn_alphanumeric,
    basic: sortFn_basic,
    datetime: sortFn_datetime,
  },
});

const columnHelper = createColumnHelper<typeof features, DogovorRow>();

const numericColumns = new Set(['cost', 'paid']);

const columns = columnHelper.columns([
  columnHelper.accessor('idA', {
    header: 'ID A',
    sortFn: 'basic',
    sortDescFirst: false,
    cell: (info) => (
      <span className="font-mono text-[11px] tabular-nums text-muted">{info.getValue()}</span>
    ),
  }),
  columnHelper.accessor('object', {
    header: 'Объект',
    cell: (info) => (
      <div className="truncate font-medium text-ink" title={info.getValue()}>
        {info.getValue() || '—'}
      </div>
    ),
  }),
  columnHelper.accessor('work', {
    header: 'Работа',
    cell: (info) => (
      <div className="truncate text-ink-soft" title={info.getValue()}>
        {info.getValue() || '—'}
      </div>
    ),
  }),
  columnHelper.accessor('contractor', {
    header: 'Подрядчик',
    cell: (info) => (
      <div className="truncate text-ink-soft" title={info.getValue()}>
        {info.getValue() || '—'}
      </div>
    ),
  }),
  columnHelper.accessor('contract', {
    header: 'Договор',
    cell: (info) => (
      <div className="truncate" title={info.getValue()}>
        {info.getValue() || '—'}
      </div>
    ),
  }),
  columnHelper.accessor('date', {
    header: 'Дата',
    sortFn: 'datetime',
    sortDescFirst: true,
    cell: (info) => <span className="whitespace-nowrap">{formatDate(info.getValue())}</span>,
  }),
  columnHelper.accessor('cost', {
    header: 'Стоимость',
    sortFn: 'basic',
    sortDescFirst: true,
    cell: (info) => (
      <span className="font-medium tabular-nums text-ink">{formatMoney(info.getValue())}</span>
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
        <span
          className={cn('tabular-nums', overspent ? 'font-medium text-warning' : 'text-ink-soft')}
          title={overspent ? 'Оплачено больше стоимости договора' : undefined}
        >
          {formatMoney(paid)}
        </span>
      );
    },
  }),
  columnHelper.accessor('statusWork', {
    header: 'Статус работ',
    cell: (info) => (
      <span className="block truncate text-[12px] text-muted" title={info.getValue()}>
        {info.getValue() || '—'}
      </span>
    ),
  }),
  columnHelper.accessor('statusA', {
    header: 'Статус А',
    cell: (info) => {
      const value = info.getValue();
      return <Badge tone={statusTone(value)}>{statusLabel(value)}</Badge>;
    },
  }),
  columnHelper.display({
    id: 'open',
    header: '',
    cell: () => (
      <ChevronRight
        size={15}
        className="mx-auto text-muted transition-transform group-hover:translate-x-0.5"
      />
    ),
  }),
]);

const COLUMN_WIDTHS: Record<string, number> = {
  idA: 96,
  object: 132,
  work: 232,
  contractor: 200,
  contract: 232,
  date: 104,
  cost: 142,
  paid: 142,
  statusWork: 156,
  statusA: 176,
  open: 40,
};

const ROW_HEIGHT = 48;

function SortIcon({ direction }: { direction: false | 'asc' | 'desc' }) {
  if (direction === 'asc') return <ArrowUp size={12} />;
  if (direction === 'desc') return <ArrowDown size={12} />;
  return <ArrowUpDown size={12} className="opacity-30" />;
}

export interface ContractsTableProps {
  rows: DogovorRow[];
  total: number;
  selectedRowId?: number;
  onOpen: (idA: number, idH: number) => void;
}

export function ContractsTable({ rows, total, selectedRowId, onOpen }: ContractsTableProps) {
  const scrollRef = useRef<HTMLDivElement>(null);
  const [sorting, setSorting] = useState<SortingState>([{ id: 'date', desc: true }]);

  const table = useTable({
    data: rows,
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
    estimateSize: () => ROW_HEIGHT,
    overscan: 12,
  });

  const virtualRows = virtualizer.getVirtualItems();
  const paddingTop = virtualRows.length > 0 ? virtualRows[0].start : 0;
  const paddingBottom =
    virtualRows.length > 0
      ? virtualizer.getTotalSize() - virtualRows[virtualRows.length - 1].end
      : 0;

  const headerGroup = table.getHeaderGroups()[0];

  return (
    <div>
      <div className="relative">
        <div
          ref={scrollRef}
          role="region"
          aria-label="Реестр договоров"
          tabIndex={0}
          className="h-[min(66vh,720px)] min-h-[380px] overflow-auto overscroll-contain"
        >
          <table className="w-full min-w-[1652px] table-fixed border-separate border-spacing-0">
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
                        'sticky top-0 z-10 border-b border-line bg-surface-2/95 px-3 py-2.5 backdrop-blur',
                        numeric && 'text-right',
                      )}
                    >
                      {header.isPlaceholder ? null : canSort ? (
                        <button
                          type="button"
                          onClick={header.column.getToggleSortingHandler()}
                          className={cn(
                            'flex w-full items-center gap-1 text-[10px] font-semibold uppercase tracking-[0.08em] text-muted transition-colors hover:text-ink',
                            numeric && 'justify-end',
                          )}
                        >
                          {flexRender(header.column.columnDef.header, header.getContext())}
                          <SortIcon direction={sorted} />
                        </button>
                      ) : (
                        <span className="block text-[10px] font-semibold uppercase tracking-[0.08em] text-muted">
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
                  <td colSpan={headerGroup?.headers.length ?? 1} className="h-0 p-0" style={{ height: paddingTop }} />
                </tr>
              ) : null}

              {virtualRows.map((virtualRow) => {
                const row = tableRows[virtualRow.index];
                const selected = selectedRowId === row.original.idH;

                return (
                  <tr
                    key={row.id}
                    tabIndex={0}
                    style={{ height: ROW_HEIGHT }}
                    onClick={() => onOpen(row.original.idA, row.original.idH)}
                    onKeyDown={(event) => {
                      if (event.key === 'Enter' || event.key === ' ') {
                        event.preventDefault();
                        onOpen(row.original.idA, row.original.idH);
                      }
                    }}
                    aria-label={`Договор ${row.original.contract || row.original.idA}`}
                    aria-haspopup="dialog"
                    className={cn(
                      'group cursor-pointer transition-colors hover:bg-accent-soft/45',
                      selected && 'bg-accent-soft/60',
                    )}
                  >
                    {row.getAllCells().map((cell) => {
                      const numeric = numericColumns.has(cell.column.id);

                      return (
                        <td
                          key={cell.id}
                          className={cn(
                            'overflow-hidden border-b border-line/60 px-3 align-middle',
                            numeric && 'text-right',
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
                  <td colSpan={headerGroup?.headers.length ?? 1} className="h-0 p-0" style={{ height: paddingBottom }} />
                </tr>
              ) : null}
            </tbody>
          </table>
        </div>

        {rows.length === 0 ? (
          <div className="absolute inset-x-0 bottom-0 top-[36px] grid place-items-center bg-surface/85 backdrop-blur-[1px]">
            <EmptyState
              title="Ничего не найдено"
              description="Измените запрос или сбросьте фильтры — в реестре есть данные по другим объектам и статусам."
            />
          </div>
        ) : null}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line px-4 py-3 text-[11px] text-muted sm:px-5">
        <span>
          Строк в выборке: <b className="font-semibold text-ink">{formatNumber(rows.length)}</b> из{' '}
          {formatNumber(total)}
        </span>
        <span className="hidden sm:inline">
          Клик по строке — карточка договора · сортировка по заголовку
        </span>
      </div>
    </div>
  );
}

import { useEffect, useRef } from 'react';
import { useVirtualizer } from '@tanstack/react-virtual';
import { Building2, MapPin } from 'lucide-react';
import { cn } from '../../lib/cn';
import { formatDate, formatMoney } from '../../lib/format';
import type { SortState } from '../../lib/sort';
import { statusLabel, statusTone } from '../../lib/status';
import type { TableDensity } from '../../lib/tableSettings';
import { Badge } from '../ui/Badge';
import { SortableTh } from '../ui/SortableTh';
import { Tooltip } from '../ui/Tooltip';
import {
  CLOSING_COLUMN_LABELS,
  CLOSING_COLUMN_ORDER,
  CLOSING_COLUMN_WIDTHS,
  type ClosingDocRow,
  type ClosingSortKey,
} from './closingsModel';

const thClass =
  'sticky top-0 z-10 whitespace-nowrap border-b border-line bg-surface-2 px-3 py-2.5 text-left text-[10px] font-semibold uppercase tracking-[0.08em] text-muted';
const tdClass = 'border-b border-line/60 px-3 py-2.5 align-middle text-[12px] text-ink-soft';

export interface ClosingsTableProps {
  rows: ClosingDocRow[];
  sort: SortState<ClosingSortKey>;
  onSort: (key: ClosingSortKey) => void;
  selectedObjects: string[];
  selectedContractors: string[];
  onOpenContract: (idA: number) => void;
  onOpenObjectCard: (value: string) => void;
  onOpenContractorCard: (value: string) => void;
  onToggleObject: (value: string) => void;
  onToggleContractor: (value: string) => void;
  hiddenColumns: Set<string>;
  density: TableDensity;
}

export function ClosingsTable({
  rows,
  sort,
  onSort,
  selectedObjects,
  selectedContractors,
  onOpenContract,
  onOpenObjectCard,
  onOpenContractorCard,
  onToggleObject,
  onToggleContractor,
  hiddenColumns,
  density,
}: ClosingsTableProps) {
  const scrollRef = useRef<HTMLDivElement>(null);
  const rowHeight = density === 'compact' ? 40 : 46;
  const cellClass = cn(tdClass, density === 'compact' && 'py-1.5');
  const show = (key: ClosingSortKey) => !hiddenColumns.has(key);
  const visibleColumns = CLOSING_COLUMN_ORDER.filter(show);
  const tableMinWidth = Math.max(
    520,
    visibleColumns.reduce((sum, key) => sum + CLOSING_COLUMN_WIDTHS[key], 0),
  );
  // TanStack Virtual несовместим с React Compiler; компонент сознательно не мемоизируется.
  // eslint-disable-next-line react-hooks/incompatible-library
  const virtualizer = useVirtualizer({
    count: rows.length,
    getScrollElement: () => scrollRef.current,
    estimateSize: () => rowHeight,
    overscan: 14,
  });

  useEffect(() => {
    virtualizer.measure();
  }, [virtualizer, rows.length, rowHeight]);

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
      aria-label="Реестр закрытий"
      tabIndex={0}
      className="table-scroll h-[min(68vh,760px)] min-h-[420px] overflow-auto overscroll-contain outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-accent/30"
    >
      <table
        className="w-full table-fixed border-separate border-spacing-0 text-[12px]"
        style={{ minWidth: tableMinWidth }}
      >
        <colgroup>
          {visibleColumns.map((key) => (
            <col key={key} style={{ width: CLOSING_COLUMN_WIDTHS[key] }} />
          ))}
        </colgroup>
        <thead>
          <tr>
            {visibleColumns.map((key) => (
              <SortableTh
                key={key}
                label={CLOSING_COLUMN_LABELS[key]}
                sortKey={key}
                sort={sort}
                onSort={onSort}
                className={thClass}
                alignRight={key === 'amount' || key === 'status'}
              />
            ))}
          </tr>
        </thead>
        <tbody>
          {paddingTop > 0 ? (
            <tr aria-hidden>
              <td colSpan={visibleColumns.length} className="h-0 p-0" style={{ height: paddingTop }} />
            </tr>
          ) : null}

          {virtualRows.map((virtualRow) => {
            const doc = rows[virtualRow.index];
            const objectActive = selectedObjects.includes(doc.object);
            const contractorActive = selectedContractors.includes(doc.contractor);

            return (
              <tr
                key={doc.key}
                style={{ height: rowHeight }}
                className="transition-colors hover:bg-accent-soft/35"
              >
                {show('kind') ? (
                  <td className={cellClass}>
                    <Badge tone={doc.kind === 'КС2' ? 'accent' : 'info'}>{doc.kind}</Badge>
                  </td>
                ) : null}
                {show('number') ? (
                  <td className={cn(cellClass, 'whitespace-nowrap')}>
                    {doc.number ? (
                      doc.link ? (
                        <Tooltip content="Открыть документ в новой вкладке">
                          <a
                            href={doc.link}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="font-medium text-accent underline decoration-accent/40 underline-offset-2 transition-colors hover:decoration-accent"
                          >
                            {doc.number}
                          </a>
                        </Tooltip>
                      ) : (
                        <span className="font-medium text-ink">{doc.number}</span>
                      )
                    ) : (
                      '—'
                    )}
                  </td>
                ) : null}
                {show('date') ? (
                  <td className={cn(cellClass, 'whitespace-nowrap tabular-nums')}>
                    {formatDate(doc.date)}
                  </td>
                ) : null}
                {show('contract') ? (
                  <td className={cellClass}>
                    <Tooltip content={`Открыть карточку договора: ${doc.contract}`}>
                      <button
                        type="button"
                        onClick={() => onOpenContract(doc.idA)}
                        className="block w-full truncate text-left font-medium text-ink transition-colors hover:text-accent hover:underline"
                      >
                        {doc.contract}
                      </button>
                    </Tooltip>
                  </td>
                ) : null}
                {show('work') ? (
                  <td className={cellClass}>
                    <div className="w-full truncate" title={doc.work || undefined}>
                      {doc.work || '—'}
                    </div>
                  </td>
                ) : null}
                {show('object') ? (
                  <td className={cellClass}>
                    <div className="flex min-w-0 items-center gap-1">
                      <Tooltip
                        content={
                          objectActive
                            ? `Снять фильтр по объекту: ${doc.object}`
                            : `Фильтровать по объекту: ${doc.object}`
                        }
                      >
                        <button
                          type="button"
                          aria-pressed={objectActive}
                          onClick={() => onToggleObject(doc.object)}
                          className={cn(
                            'inline-flex min-w-0 flex-1 items-center gap-1.5 truncate text-left transition-colors hover:text-accent',
                            objectActive ? 'text-accent' : 'text-ink-soft',
                          )}
                        >
                          {objectActive ? (
                            <span aria-hidden className="size-1.5 shrink-0 rounded-full bg-accent" />
                          ) : null}
                          <span className="truncate">{doc.object || '—'}</span>
                        </button>
                      </Tooltip>
                      <Tooltip content={`Открыть карточку объекта: ${doc.object}`}>
                        <button
                          type="button"
                          aria-label={`Открыть карточку объекта: ${doc.object}`}
                          onClick={() => onOpenObjectCard(doc.object)}
                          className="grid size-6 shrink-0 place-items-center rounded-lg text-muted transition-colors hover:bg-accent-soft hover:text-accent"
                        >
                          <MapPin size={13} />
                        </button>
                      </Tooltip>
                    </div>
                  </td>
                ) : null}
                {show('contractor') ? (
                  <td className={cellClass}>
                    <div className="flex min-w-0 items-center gap-1">
                      <Tooltip
                        content={
                          contractorActive
                            ? `Снять фильтр по подрядчику: ${doc.contractor}`
                            : `Фильтровать по подрядчику: ${doc.contractor}`
                        }
                      >
                        <button
                          type="button"
                          aria-pressed={contractorActive}
                          onClick={() => onToggleContractor(doc.contractor)}
                          className={cn(
                            'inline-flex min-w-0 flex-1 items-center gap-1.5 truncate text-left transition-colors hover:text-accent',
                            contractorActive ? 'text-accent' : 'text-ink-soft',
                          )}
                        >
                          {contractorActive ? (
                            <span aria-hidden className="size-1.5 shrink-0 rounded-full bg-accent" />
                          ) : null}
                          <span className="truncate">{doc.contractor || '—'}</span>
                        </button>
                      </Tooltip>
                      <Tooltip content={`Открыть карточку подрядчика: ${doc.contractor}`}>
                        <button
                          type="button"
                          aria-label={`Открыть карточку подрядчика: ${doc.contractor}`}
                          onClick={() => onOpenContractorCard(doc.contractor)}
                          className="grid size-6 shrink-0 place-items-center rounded-lg text-muted transition-colors hover:bg-accent-soft hover:text-accent"
                        >
                          <Building2 size={13} />
                        </button>
                      </Tooltip>
                    </div>
                  </td>
                ) : null}
                {show('amount') ? (
                  <td className={cn(cellClass, 'whitespace-nowrap text-right font-medium tabular-nums text-ink')}>
                    {formatMoney(doc.amount)}
                  </td>
                ) : null}
                {show('status') ? (
                  <td className={cn(cellClass, 'text-right')}>
                    {doc.status ? (
                      <Badge tone={statusTone(doc.status)}>{statusLabel(doc.status)}</Badge>
                    ) : (
                      '—'
                    )}
                  </td>
                ) : null}
              </tr>
            );
          })}

          {paddingBottom > 0 ? (
            <tr aria-hidden>
              <td colSpan={visibleColumns.length} className="h-0 p-0" style={{ height: paddingBottom }} />
            </tr>
          ) : null}
        </tbody>
      </table>
    </div>
  );
}


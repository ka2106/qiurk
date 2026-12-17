import { useMemo, useState } from 'react';
import { Link } from 'react-router';
import { Building2, ChevronDown, ChevronUp, MapPin } from 'lucide-react';
import type { EntitySummaryRow } from '../../data/selectors';
import { contractsLink } from '../../lib/entityStats';
import { cn } from '../../lib/cn';
import { formatMoney, formatNumber, formatPercent } from '../../lib/format';
import type { TableDensity } from '../../lib/tableSettings';
import { EmptyState } from '../ui/Feedback';
import { Tooltip } from '../ui/Tooltip';

const thClass =
  'sticky top-0 z-10 border-b border-line bg-surface-2 px-3 py-2.5 text-left text-[10px] font-semibold uppercase tracking-[0.08em] text-muted';
const tdClass = 'border-b border-line/60 px-3 py-2.5 align-middle text-[12px] text-ink-soft';

type EntitySortKey =
  | 'name'
  | 'contracts'
  | 'cost'
  | 'paid'
  | 'paidShare'
  | 'advanceShare'
  | 'closedSum'
  | 'closureShare'
  | 'remainder';

function SortableTh({
  label,
  sortKey,
  alignRight = false,
  sort,
  onSort,
}: {
  label: string;
  sortKey: EntitySortKey;
  alignRight?: boolean;
  sort: { key: EntitySortKey; desc: boolean };
  onSort: (key: EntitySortKey) => void;
}) {
  const active = sort.key === sortKey;

  return (
    <th
      className={cn(thClass, alignRight && 'text-right')}
      aria-sort={active ? (sort.desc ? 'descending' : 'ascending') : 'none'}
    >
      <Tooltip content={`Сортировать: ${label}`}>
        <button
          type="button"
          onClick={() => onSort(sortKey)}
          aria-label={`Сортировать: ${label}`}
          className={cn(
            'inline-flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-[0.08em] transition-colors hover:text-ink',
            active ? 'text-accent' : 'text-muted',
          )}
        >
          {label}
          {active ? (
            sort.desc ? (
              <ChevronDown size={13} className="shrink-0" />
            ) : (
              <ChevronUp size={13} className="shrink-0" />
            )
          ) : null}
        </button>
      </Tooltip>
    </th>
  );
}

export function EntitySummaryTable({
  rows,
  kind,
  onOpenObject,
  onOpenContractor,
  advanceShare,
  hiddenColumns,
  density,
}: {
  rows: EntitySummaryRow[];
  kind: 'object' | 'contractor';
  onOpenObject?: (name: string) => void;
  onOpenContractor?: (name: string) => void;
  advanceShare: Map<string, number>;
  hiddenColumns: Set<string>;
  density: TableDensity;
}) {
  const [sort, setSort] = useState<{ key: EntitySortKey; desc: boolean }>({
    key: 'cost',
    desc: true,
  });
  const cellClass = cn(tdClass, density === 'compact' && 'py-1.5');
  const show = (columnId: string) => !hiddenColumns.has(columnId);

  const sortedRows = useMemo(() => {
    return [...rows].sort((a, b) => {
      let diff: number;
      if (sort.key === 'name') {
        diff = a.name.localeCompare(b.name, 'ru');
      } else if (sort.key === 'advanceShare') {
        diff = (advanceShare.get(a.name) ?? 0) - (advanceShare.get(b.name) ?? 0);
      } else {
        diff = a[sort.key] - b[sort.key];
      }
      return sort.desc ? -diff : diff;
    });
  }, [rows, sort, advanceShare]);

  function toggleSort(key: EntitySortKey) {
    setSort((previous) =>
      previous.key === key ? { key, desc: !previous.desc } : { key, desc: key !== 'name' },
    );
  }

  if (rows.length === 0) {
    return <EmptyState title="Нет данных для сводки" />;
  }

  return (
    <div className="max-h-[560px] overflow-auto">
      <table className="w-full min-w-[960px] border-separate border-spacing-0 text-[12px]">
        <thead>
          <tr>
            <SortableTh
              label={kind === 'object' ? 'Объект / город' : 'Подрядчик'}
              sortKey="name"
              sort={sort}
              onSort={toggleSort}
            />
            {show('contracts') ? (
              <SortableTh
                label="Договоров"
                sortKey="contracts"
                alignRight
                sort={sort}
                onSort={toggleSort}
              />
            ) : null}
            {show('cost') ? (
              <SortableTh label="Сумма" sortKey="cost" alignRight sort={sort} onSort={toggleSort} />
            ) : null}
            {show('paid') ? (
              <SortableTh
                label="Оплачено"
                sortKey="paid"
                alignRight
                sort={sort}
                onSort={toggleSort}
              />
            ) : null}
            {show('paidShare') ? (
              <SortableTh
                label="% оплат"
                sortKey="paidShare"
                alignRight
                sort={sort}
                onSort={toggleSort}
              />
            ) : null}
            {show('advanceShare') ? (
              <SortableTh
                label="% авансов"
                sortKey="advanceShare"
                alignRight
                sort={sort}
                onSort={toggleSort}
              />
            ) : null}
            {show('closedSum') ? (
              <SortableTh
                label="Закрыто"
                sortKey="closedSum"
                alignRight
                sort={sort}
                onSort={toggleSort}
              />
            ) : null}
            {show('closureShare') ? (
              <SortableTh
                label="% закрытия"
                sortKey="closureShare"
                alignRight
                sort={sort}
                onSort={toggleSort}
              />
            ) : null}
            {show('remainder') ? (
              <SortableTh
                label="К закрытию"
                sortKey="remainder"
                alignRight
                sort={sort}
                onSort={toggleSort}
              />
            ) : null}
          </tr>
        </thead>
        <tbody>
          {sortedRows.map((row) => {
            const openCard =
              kind === 'contractor'
                ? onOpenContractor
                  ? () => onOpenContractor(row.name)
                  : undefined
                : onOpenObject
                  ? () => onOpenObject(row.name)
                  : undefined;
            const cardTitle =
              kind === 'contractor'
                ? `Открыть карточку подрядчика: ${row.name}`
                : `Открыть карточку объекта: ${row.name}`;

            return (
              <tr key={row.name} className="transition-colors hover:bg-surface-2/60">
                <td className={cellClass}>
                  <div className="flex min-w-0 items-center gap-1">
                    {openCard ? (
                      <>
                        <Tooltip content={cardTitle}>
                          <button
                            type="button"
                            onClick={openCard}
                            className="block min-w-0 max-w-[320px] truncate text-left font-medium text-ink transition-colors hover:text-accent hover:underline"
                          >
                            {row.name}
                          </button>
                        </Tooltip>
                        <Tooltip
                          content={
                            kind === 'contractor' ? 'Карточка подрядчика' : 'Карточка объекта'
                          }
                        >
                          <button
                            type="button"
                            aria-label={cardTitle}
                            onClick={openCard}
                            className="grid size-6 shrink-0 place-items-center rounded-lg text-muted transition-colors hover:bg-accent-soft hover:text-accent"
                          >
                            {kind === 'contractor' ? (
                              <Building2 size={13} />
                            ) : (
                              <MapPin size={13} />
                            )}
                          </button>
                        </Tooltip>
                      </>
                    ) : (
                      <Tooltip content={`Открыть договоры: ${row.name}`}>
                        <Link
                          to={contractsLink(kind, row.name)}
                          className="block min-w-0 max-w-[320px] truncate font-medium text-ink transition-colors hover:text-accent hover:underline"
                        >
                          {row.name}
                        </Link>
                      </Tooltip>
                    )}
                  </div>
                </td>
                {show('contracts') ? (
                  <td className={cn(cellClass, 'text-right tabular-nums')}>
                    {formatNumber(row.contracts)}
                  </td>
                ) : null}
                {show('cost') ? (
                  <td className={cn(cellClass, 'text-right font-medium tabular-nums text-ink')}>
                    {formatMoney(row.cost)}
                  </td>
                ) : null}
                {show('paid') ? (
                  <td className={cn(cellClass, 'text-right tabular-nums')}>
                    {formatMoney(row.paid)}
                  </td>
                ) : null}
                {show('paidShare') ? (
                  <td className={cn(cellClass, 'text-right tabular-nums')}>
                    {formatPercent(row.paidShare)}
                  </td>
                ) : null}
                {show('advanceShare') ? (
                  <td className={cn(cellClass, 'text-right tabular-nums')}>
                    {formatPercent(advanceShare.get(row.name) ?? 0)}
                  </td>
                ) : null}
                {show('closedSum') ? (
                  <td className={cn(cellClass, 'text-right tabular-nums')}>
                    {formatMoney(row.closedSum)}
                  </td>
                ) : null}
                {show('closureShare') ? (
                  <td className={cn(cellClass, 'text-right tabular-nums')}>
                    {formatPercent(row.closureShare)}
                  </td>
                ) : null}
                {show('remainder') ? (
                  <td
                    className={cn(
                      cellClass,
                      'text-right tabular-nums',
                      row.remainder < 0 && 'font-medium text-danger',
                    )}
                  >
                    {formatMoney(row.remainder)}
                  </td>
                ) : null}
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

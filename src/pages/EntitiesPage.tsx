import { useMemo, useState } from 'react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router';
import { Building2, ChevronDown, ChevronRight, ChevronUp, MapPin, Users, Wallet } from 'lucide-react';
import { EntityDrawer } from '../components/contracts/EntityDrawer';
import { PageHeader } from '../components/layout/PageHeader';
import { Badge } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { Card, CardDescription, CardHeader, CardTitle } from '../components/ui/Card';
import { EmptyState, ErrorNotice, Skeleton } from '../components/ui/Feedback';
import { Meter } from '../components/ui/Meter';
import { Tooltip } from '../components/ui/Tooltip';
import {
  aggregateByEntity,
  type EntitySummaryRow,
} from '../data/selectors';
import { usePageTitle } from '../hooks/usePageTitle';
import { useQiurkData } from '../hooks/useQiurkData';
import { excludeCisObjects } from '../lib/cis';
import { buildReturnCardTarget } from '../lib/returnCard';
import { cn } from '../lib/cn';
import {
  formatMoney,
  formatMoneyCompact,
  formatNumber,
  formatPercent,
  plural,
} from '../lib/format';

const thClass =
  'sticky top-0 z-10 border-b border-line bg-surface-2 px-3 py-2.5 text-left text-[10px] font-semibold uppercase tracking-[0.08em] text-muted';
const tdClass = 'border-b border-line/60 px-3 py-2.5 align-middle text-[12px] text-ink-soft';

function contractsLink(kind: 'object' | 'contractor', name: string): string {
  const key = kind === 'object' ? 'object' : 'contractor';
  return `/contracts?${key}=${encodeURIComponent(name)}`;
}

function ObjectCard({
  row,
  onOpenObject,
}: {
  row: EntitySummaryRow;
  onOpenObject: (name: string) => void;
}) {
  return (
    <Card className="flex flex-col gap-3 p-4 transition-shadow hover:shadow-pop">
      <div className="flex items-start justify-between gap-2">
        <Tooltip content={`Открыть карточку объекта: ${row.name}`}>
          <button
            type="button"
            onClick={() => onOpenObject(row.name)}
            className="min-w-0 truncate text-left text-[14px] font-semibold text-ink transition-colors hover:text-accent hover:underline"
          >
            {row.name}
          </button>
        </Tooltip>
        <Badge tone="accent" className="shrink-0 whitespace-nowrap">
          {formatNumber(row.contracts)} {plural(row.contracts, 'дог.', 'дог.', 'дог.')}
        </Badge>
      </div>

      <div>
        <p className="text-[10px] font-medium uppercase tracking-[0.08em] text-muted">
          Сумма договоров
        </p>
        <Tooltip content={formatMoney(row.cost)}>
          <p className="mt-0.5 w-fit text-[19px] font-semibold leading-tight tabular-nums text-ink">
            {formatMoneyCompact(row.cost)}
          </p>
        </Tooltip>
      </div>

      <div className="space-y-2.5">
        <div>
          <div className="flex items-baseline justify-between gap-2 text-[11px]">
            <span className="text-muted">Оплачено</span>
            <Tooltip content={formatMoney(row.paid)}>
              <span className="truncate tabular-nums text-ink-soft">
                {formatMoneyCompact(row.paid)} · {formatPercent(row.paidShare)}
              </span>
            </Tooltip>
          </div>
          <Meter value={row.paidShare} className="mt-1" />
        </div>
        <div>
          <div className="flex items-baseline justify-between gap-2 text-[11px]">
            <span className="text-muted">Закрыто</span>
            <Tooltip
              content={`${formatMoney(row.closedSum)} · ${formatPercent(row.closureShare)} от оплат`}
            >
              <span className="truncate tabular-nums text-ink-soft">
                {formatMoneyCompact(row.closedSum)} · {formatPercent(row.closureShare)}
              </span>
            </Tooltip>
          </div>
          <Meter value={row.closureShare} className="mt-1" barClassName="bg-success" />
        </div>
      </div>

      <div className="flex items-center justify-between gap-2 border-t border-line pt-2 text-[12px]">
        <span className="text-muted">
          К закрытию{' '}
          <Tooltip content={formatMoney(row.remainder)}>
            <span
              className={cn(
                'ml-1 font-medium tabular-nums',
                row.remainder < 0 ? 'text-warning' : 'text-ink',
              )}
            >
              {formatMoneyCompact(row.remainder)}
            </span>
          </Tooltip>
        </span>
        <Tooltip content={`Открыть договоры объекта: ${row.name}`}>
          <Link
            to={contractsLink('object', row.name)}
            className="inline-flex shrink-0 items-center gap-0.5 text-[11px] font-medium text-accent transition-colors hover:underline"
          >
            Договоры
            <ChevronRight size={12} />
          </Link>
        </Tooltip>
      </div>
    </Card>
  );
}

type EntitySortKey =
  | 'name'
  | 'contracts'
  | 'cost'
  | 'paid'
  | 'paidShare'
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

function EntitySummaryTable({
  rows,
  kind,
  onOpenObject,
  onOpenContractor,
}: {
  rows: EntitySummaryRow[];
  kind: 'object' | 'contractor';
  onOpenObject?: (name: string) => void;
  onOpenContractor?: (name: string) => void;
}) {
  const [sort, setSort] = useState<{ key: EntitySortKey; desc: boolean }>({
    key: 'cost',
    desc: true,
  });

  const sortedRows = useMemo(() => {
    return [...rows].sort((a, b) => {
      let diff: number;
      if (sort.key === 'name') {
        diff = a.name.localeCompare(b.name, 'ru');
      } else {
        diff = a[sort.key] - b[sort.key];
      }
      return sort.desc ? -diff : diff;
    });
  }, [rows, sort]);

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
      <table className="w-full min-w-[860px] border-separate border-spacing-0 text-[12px]">
        <thead>
          <tr>
            <SortableTh
              label={kind === 'object' ? 'Объект / город' : 'Подрядчик'}
              sortKey="name"
              sort={sort}
              onSort={toggleSort}
            />
            <SortableTh
              label="Договоров"
              sortKey="contracts"
              alignRight
              sort={sort}
              onSort={toggleSort}
            />
            <SortableTh label="Сумма" sortKey="cost" alignRight sort={sort} onSort={toggleSort} />
            <SortableTh
              label="Оплачено"
              sortKey="paid"
              alignRight
              sort={sort}
              onSort={toggleSort}
            />
            <SortableTh
              label="% оплат"
              sortKey="paidShare"
              alignRight
              sort={sort}
              onSort={toggleSort}
            />
            <SortableTh
              label="Закрыто"
              sortKey="closedSum"
              alignRight
              sort={sort}
              onSort={toggleSort}
            />
            <SortableTh
              label="% закрытия"
              sortKey="closureShare"
              alignRight
              sort={sort}
              onSort={toggleSort}
            />
            <SortableTh
              label="К закрытию"
              sortKey="remainder"
              alignRight
              sort={sort}
              onSort={toggleSort}
            />
          </tr>
        </thead>
        <tbody>
          {sortedRows.map((row) => (
            <tr key={row.name} className="transition-colors hover:bg-surface-2/60">
              <td className={tdClass}>
                {kind === 'contractor' && onOpenContractor ? (
                  <Tooltip content={`Открыть карточку подрядчика: ${row.name}`}>
                    <button
                      type="button"
                      onClick={() => onOpenContractor(row.name)}
                      className="block max-w-[340px] truncate text-left font-medium text-ink transition-colors hover:text-accent hover:underline"
                    >
                      {row.name}
                    </button>
                  </Tooltip>
                ) : kind === 'object' && onOpenObject ? (
                  <Tooltip content={`Открыть карточку объекта: ${row.name}`}>
                    <button
                      type="button"
                      onClick={() => onOpenObject(row.name)}
                      className="block max-w-[340px] truncate text-left font-medium text-ink transition-colors hover:text-accent hover:underline"
                    >
                      {row.name}
                    </button>
                  </Tooltip>
                ) : (
                  <Tooltip content={`Открыть договоры: ${row.name}`}>
                    <Link
                      to={contractsLink(kind, row.name)}
                      className="block max-w-[340px] truncate font-medium text-ink transition-colors hover:text-accent hover:underline"
                    >
                      {row.name}
                    </Link>
                  </Tooltip>
                )}
              </td>
              <td className={cn(tdClass, 'text-right tabular-nums')}>
                {formatNumber(row.contracts)}
              </td>
              <td className={cn(tdClass, 'text-right font-medium tabular-nums text-ink')}>
                {formatMoney(row.cost)}
              </td>
              <td className={cn(tdClass, 'text-right tabular-nums')}>{formatMoney(row.paid)}</td>
              <td className={cn(tdClass, 'text-right tabular-nums')}>
                {formatPercent(row.paidShare)}
              </td>
              <td className={cn(tdClass, 'text-right tabular-nums')}>
                {formatMoney(row.closedSum)}
              </td>
              <td className={cn(tdClass, 'text-right tabular-nums')}>
                {formatPercent(row.closureShare)}
              </td>
              <td
                className={cn(
                  tdClass,
                  'text-right tabular-nums',
                  row.remainder < 0 && 'font-medium text-warning',
                )}
              >
                {formatMoney(row.remainder)}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function EntitiesPage() {
  usePageTitle('Объекты и подрядчики');
  const navigate = useNavigate();
  const location = useLocation();
  const [params, setParams] = useSearchParams();
  const selectedObject = params.get('objectCard');
  const selectedContractor = params.get('contractorCard');
  const currentCardOpen = Boolean(selectedObject || selectedContractor);
  const cardDepth = (location.state as { cardDepth?: number } | null)?.cardDepth ?? 0;
  const nextCardDepth = currentCardOpen ? Math.max(cardDepth, 1) + 1 : 1;
  const canGoBack = currentCardOpen && cardDepth > 1;
  const goBack = () => navigate(-1);

  const openObject = (name: string) => {
    setParams(
      (previous) => {
        const updated = new URLSearchParams(previous);
        updated.delete('contractorCard');
        updated.set('objectCard', name);
        return updated;
      },
      { state: { cardDepth: nextCardDepth } },
    );
  };

  const closeObject = () => {
    setParams(
      (previous) => {
        const updated = new URLSearchParams(previous);
        updated.delete('objectCard');
        return updated;
      },
      { replace: true },
    );
  };

  const openContractor = (name: string) => {
    setParams(
      (previous) => {
        const updated = new URLSearchParams(previous);
        updated.delete('objectCard');
        updated.set('contractorCard', name);
        return updated;
      },
      { state: { cardDepth: nextCardDepth } },
    );
  };

  const closeContractor = () => {
    setParams(
      (previous) => {
        const updated = new URLSearchParams(previous);
        updated.delete('contractorCard');
        return updated;
      },
      { replace: true },
    );
  };

  const openContract = (idA: number, idH: number) => {
    navigate(`/contracts?contract=${idA}&row=${idH}`, {
      state: { cardDepth: nextCardDepth },
    });
  };

  const openEntityContracts = (kind: 'contractor' | 'object', value: string) => {
    const key = kind === 'object' ? 'object' : 'contractor';
    navigate(`/contracts?${key}=${encodeURIComponent(value)}`, {
      state: { returnToCard: buildReturnCardTarget(kind, value) },
    });
  };

  const openEntityClosings = (kind: 'contractor' | 'object', value: string) => {
    const key = kind === 'object' ? 'object' : 'contractor';
    navigate(`/closings?${key}=${encodeURIComponent(value)}`, {
      state: { returnToCard: buildReturnCardTarget(kind, value) },
    });
  };

  const {
    contracts,
    summary,
    contractsState,
    summaryState,
    summaryError,
    error,
    excludeCis,
    reload,
  } = useQiurkData();

  const baseContracts = useMemo(
    () => (excludeCis ? excludeCisObjects(contracts) : contracts),
    [contracts, excludeCis],
  );

  const objects = useMemo(
    () => (summary ? aggregateByEntity(baseContracts, 'object', summary) : []),
    [baseContracts, summary],
  );
  const contractors = useMemo(
    () => (summary ? aggregateByEntity(baseContracts, 'contractor', summary) : []),
    [baseContracts, summary],
  );

  const loading = contractsState === 'loading' || summaryState === 'loading';

  if (contractsState === 'error') {
    return (
      <div className="flex flex-col gap-6">
        <PageHeader eyebrow="Справочник" title="Объекты и подрядчики" />
        <ErrorNotice
          title="Данные недоступны"
          description={error ?? undefined}
          action={
            <Button size="sm" onClick={reload}>
              Повторить
            </Button>
          }
        />
      </div>
    );
  }

  if (summaryState === 'error') {
    return (
      <div className="flex flex-col gap-6">
        <PageHeader eyebrow="Справочник" title="Объекты и подрядчики" />
        <ErrorNotice
          title="Не удалось загрузить агрегаты"
          description={summaryError ?? undefined}
          action={
            <Button size="sm" onClick={reload}>
              Повторить
            </Button>
          }
        />
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        eyebrow="Справочник"
        title="Объекты и подрядчики"
        description="Карточки объектов и сводные таблицы по подрядчикам и городам — по законтрактованным договорам со стоимостью больше 0."
        actions={
          <Badge tone="accent" className="h-7 px-3 text-[12px]">
            {formatNumber(objects.length)} {plural(objects.length, 'объект', 'объекта', 'объектов')}
          </Badge>
        }
      />

      {loading ? (
        <div className="flex flex-col gap-4">
          <Skeleton className="h-7 w-48" />
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {Array.from({ length: 6 }).map((_, index) => (
              <Skeleton key={index} className="h-52 w-full" />
            ))}
          </div>
        </div>
      ) : (
        <>
          <section className="flex flex-col gap-3">
            <div className="flex items-center gap-2">
              <MapPin size={16} className="text-accent" />
              <h2 className="text-[13px] font-semibold uppercase tracking-[0.1em] text-muted">
                Карточки объектов / городов
              </h2>
            </div>
            {objects.length === 0 ? (
              <Card className="p-5">
                <EmptyState title="Нет объектов для отображения" />
              </Card>
            ) : (
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
                {objects.map((row) => (
                  <ObjectCard key={row.name} row={row} onOpenObject={openObject} />
                ))}
              </div>
            )}
          </section>

          <section className="flex flex-col gap-3">
            <div className="flex items-center gap-2">
              <Users size={16} className="text-accent" />
              <h2 className="text-[13px] font-semibold uppercase tracking-[0.1em] text-muted">
                Сводная информация по подрядчикам
              </h2>
            </div>
            <Card className="overflow-hidden">
              <CardHeader className="border-b border-line">
                <div>
                  <CardTitle>Подрядчики</CardTitle>
                  <CardDescription>
                    {formatNumber(contractors.length)}{' '}
                    {plural(contractors.length, 'подрядчик', 'подрядчика', 'подрядчиков')} с
                    законтрактованными договорами
                  </CardDescription>
                </div>
                <Wallet size={16} className="text-muted" />
              </CardHeader>
              <EntitySummaryTable
                rows={contractors}
                kind="contractor"
                onOpenContractor={openContractor}
              />
            </Card>
          </section>

          <section className="flex flex-col gap-3">
            <div className="flex items-center gap-2">
              <Building2 size={16} className="text-accent" />
              <h2 className="text-[13px] font-semibold uppercase tracking-[0.1em] text-muted">
                Сводная информация по городам / объектам
              </h2>
            </div>
            <Card className="overflow-hidden">
              <CardHeader className="border-b border-line">
                <div>
                  <CardTitle>Объекты / города</CardTitle>
                  <CardDescription>
                    {formatNumber(objects.length)}{' '}
                    {plural(objects.length, 'объект', 'объекта', 'объектов')}
                  </CardDescription>
                </div>
                <Building2 size={16} className="text-muted" />
              </CardHeader>
              <EntitySummaryTable
                rows={objects}
                kind="object"
                onOpenObject={openObject}
              />
            </Card>
          </section>
        </>
      )}

      <EntityDrawer
        key={selectedObject ? `object:${selectedObject}` : 'object:none'}
        kind="object"
        name={selectedObject}
        onClose={closeObject}
        onBack={canGoBack ? goBack : undefined}
        onOpenContract={openContract}
        onOpenEntity={openContractor}
        onOpenContracts={openEntityContracts}
        onOpenClosings={openEntityClosings}
      />
      <EntityDrawer
        key={selectedContractor ? `contractor:${selectedContractor}` : 'contractor:none'}
        kind="contractor"
        name={selectedContractor}
        onClose={closeContractor}
        onBack={canGoBack ? goBack : undefined}
        onOpenContract={openContract}
        onOpenEntity={openObject}
        onOpenContracts={openEntityContracts}
        onOpenClosings={openEntityClosings}
      />
    </div>
  );
}

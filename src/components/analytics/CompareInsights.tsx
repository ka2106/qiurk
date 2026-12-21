import { useState, type ReactNode } from 'react';
import { ChevronDown, ChevronRight } from 'lucide-react';
import { cn } from '../../lib/cn';
import {
  formatMoney,
  formatMoneyCompact,
  formatNumber,
  formatPercent,
  formatSnapshotDate,
} from '../../lib/format';
import type {
  ContractAmountAnomaly,
  PaymentStructure,
  SnapshotMovement,
} from '../../lib/snapshotInsights';
import { Card, CardDescription, CardHeader, CardTitle } from '../ui/Card';
import { EmptyState } from '../ui/Feedback';

function signedMoneyCompact(value: number): string {
  const sign = value > 0 ? '+' : value < 0 ? '−' : '';
  return `${sign}${formatMoneyCompact(Math.abs(value))}`;
}

function signedCount(value: number): string {
  const sign = value > 0 ? '+' : value < 0 ? '−' : '';
  return `${sign}${formatNumber(Math.abs(value))}`;
}

function signedPercent(value: number | null): string {
  if (value === null) return '—';
  const sign = value > 0 ? '+' : value < 0 ? '−' : '';
  return `${sign}${formatPercent(Math.abs(value))}`;
}

function deltaTone(value: number): string {
  if (value > 0) return 'text-success';
  if (value < 0) return 'text-danger';
  return 'text-muted';
}

function MovementStat({
  label,
  value,
  hint,
  tone,
}: {
  label: string;
  value: string;
  hint: ReactNode;
  tone: string;
}) {
  return (
    <div className="rounded-xl border border-line bg-surface-2/30 p-3">
      <p className="text-[10px] uppercase tracking-[0.08em] text-muted">{label}</p>
      <p className={cn('mt-1 text-[17px] font-semibold tabular-nums text-ink', tone)}>{value}</p>
      <p className="mt-0.5 text-[11px] tabular-nums text-muted">{hint}</p>
    </div>
  );
}

export function CompareMovementCard({
  movement,
  baseDate,
  compareDate,
  latestDate,
}: {
  movement: SnapshotMovement;
  baseDate: string;
  compareDate: string;
  latestDate: string;
}) {
  return (
    <Card className="min-w-0">
      <CardHeader className="border-b border-line/70">
        <div>
          <CardTitle>Движение реестра</CardTitle>
          <CardDescription>
            {formatSnapshotDate(baseDate, latestDate)} → {formatSnapshotDate(compareDate, latestDate)}
          </CardDescription>
        </div>
      </CardHeader>
      <div className="grid grid-cols-2 gap-3 p-4 sm:p-5">
        <MovementStat
          label="Новые договоры"
          value={`+${formatNumber(movement.addedContracts.count)}`}
          hint={`${formatMoneyCompact(movement.addedContracts.cost)} · оплачено ${formatMoneyCompact(movement.addedContracts.paid)}`}
          tone="text-success"
        />
        <MovementStat
          label="Выбывшие договоры"
          value={`−${formatNumber(movement.removedContracts.count)}`}
          hint={`${formatMoneyCompact(movement.removedContracts.cost)} · оплачено ${formatMoneyCompact(movement.removedContracts.paid)}`}
          tone="text-danger"
        />
        <MovementStat
          label="Новые платежи"
          value={`+${formatNumber(movement.addedPayments.count)}`}
          hint={formatMoneyCompact(movement.addedPayments.sum)}
          tone="text-success"
        />
        <MovementStat
          label="Выбывшие платежи"
          value={`−${formatNumber(movement.removedPayments.count)}`}
          hint={formatMoneyCompact(movement.removedPayments.sum)}
          tone="text-danger"
        />
      </div>
    </Card>
  );
}

export function ComparePaymentStructureCard({
  structure,
  comparisonEnabled,
  baseDate,
  compareDate,
  latestDate,
}: {
  structure: PaymentStructure;
  comparisonEnabled: boolean;
  baseDate: string;
  compareDate: string;
  latestDate: string;
}) {
  const [open, setOpen] = useState(false);
  const baseCount = structure.rows.reduce((sum, row) => sum + row.baseCount, 0);
  const compareCount = structure.rows.reduce((sum, row) => sum + row.compareCount, 0);

  return (
    <Card className="min-w-0">
      <CardHeader className="border-b border-line/70">
        <div>
          <CardTitle>Структура оплат</CardTitle>
          <CardDescription>
            {comparisonEnabled
              ? `${formatSnapshotDate(baseDate, latestDate)} → ${formatSnapshotDate(compareDate, latestDate)}`
              : formatSnapshotDate(compareDate, latestDate)}
          </CardDescription>
        </div>
      </CardHeader>
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        aria-expanded={open}
        className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left transition-colors hover:bg-surface-2/40 sm:px-5"
      >
        <span className="inline-flex items-center gap-1.5 text-[12px] font-medium text-ink-soft">
          {open ? <ChevronDown size={15} /> : <ChevronRight size={15} />}
          Итого
        </span>
        <span className="text-[14px] font-semibold tabular-nums text-ink" title={formatMoney(structure.compareTotal)}>
          {formatMoneyCompact(structure.compareTotal)}
        </span>
      </button>
      {open ? (
        structure.rows.length === 0 ? (
          <EmptyState title="Нет платежей" description="В выбранных снимках платежи не найдены." />
        ) : (
        <div className="overflow-x-auto border-t border-line/70">
          <table
            className={cn(
              'w-full border-separate border-spacing-0 text-[12px]',
              comparisonEnabled ? 'min-w-[560px]' : 'min-w-[360px]',
            )}
          >
            <thead>
              <tr>
                <th className="border-b border-line bg-surface-2/80 px-3 py-2 text-left text-[10px] font-semibold uppercase tracking-[0.08em] text-muted">
                  Категория
                </th>
                {comparisonEnabled ? (
                  <th className="border-b border-line bg-surface-2/80 px-3 py-2 text-right text-[10px] font-semibold uppercase tracking-[0.08em] text-muted">
                    {formatSnapshotDate(baseDate, latestDate)}
                  </th>
                ) : null}
                <th className="border-b border-line bg-surface-2/80 px-3 py-2 text-right text-[10px] font-semibold uppercase tracking-[0.08em] text-muted">
                  {formatSnapshotDate(compareDate, latestDate)}
                </th>
                {comparisonEnabled ? (
                  <th className="border-b border-line bg-surface-2/80 px-3 py-2 text-right text-[10px] font-semibold uppercase tracking-[0.08em] text-muted">
                    Изменение
                  </th>
                ) : null}
              </tr>
            </thead>
            <tbody>
              {structure.rows.map((row) => (
                <tr key={row.category} className="hover:bg-surface-2/40">
                  <td className="border-b border-line/60 px-3 py-2 font-medium text-ink">
                    {row.category}
                  </td>
                  {comparisonEnabled ? (
                    <td className="border-b border-line/60 px-3 py-2 text-right">
                      <p className="tabular-nums text-ink-soft" title={formatMoney(row.baseSum)}>
                        {formatMoneyCompact(row.baseSum)}
                      </p>
                      <p className="text-[10px] tabular-nums text-muted">
                        {formatNumber(row.baseCount)} шт.
                      </p>
                    </td>
                  ) : null}
                  <td className="border-b border-line/60 px-3 py-2 text-right">
                    <p className="tabular-nums text-ink" title={formatMoney(row.compareSum)}>
                      {formatMoneyCompact(row.compareSum)}
                    </p>
                    <p className="text-[10px] tabular-nums text-muted">
                      {formatNumber(row.compareCount)} шт.
                    </p>
                  </td>
                  {comparisonEnabled ? (
                    <td className="border-b border-line/60 px-3 py-2 text-right">
                      <p
                        className={cn(
                          'tabular-nums',
                          row.deltaSum === 0 && row.deltaCount === 0
                            ? 'text-muted'
                            : deltaTone(row.deltaSum),
                        )}
                      >
                        {row.deltaSum === 0 && row.deltaCount === 0
                          ? '—'
                          : signedMoneyCompact(row.deltaSum)}
                      </p>
                      <p
                        className={cn(
                          'text-[10px] tabular-nums',
                          row.deltaCount === 0 ? 'text-muted' : deltaTone(row.deltaCount),
                        )}
                      >
                        {row.deltaCount === 0 ? '0 шт.' : `${signedCount(row.deltaCount)} шт.`}
                      </p>
                    </td>
                  ) : null}
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr>
                <td className="border-b border-line/60 px-3 py-2 font-semibold text-ink">
                  Итого
                </td>
                {comparisonEnabled ? (
                  <td className="border-b border-line/60 px-3 py-2 text-right">
                    <p className="font-semibold tabular-nums text-ink">
                      {formatMoneyCompact(structure.baseTotal)}
                    </p>
                    <p className="text-[10px] tabular-nums text-muted">
                      {formatNumber(baseCount)} шт.
                    </p>
                  </td>
                ) : null}
                <td className="border-b border-line/60 px-3 py-2 text-right">
                  <p className="font-semibold tabular-nums text-ink">
                    {formatMoneyCompact(structure.compareTotal)}
                  </p>
                  <p className="text-[10px] tabular-nums text-muted">
                    {formatNumber(compareCount)} шт.
                  </p>
                </td>
                {comparisonEnabled ? (
                  <td className="border-b border-line/60 px-3 py-2 text-right">
                    <p
                      className={cn(
                        'font-semibold tabular-nums',
                        deltaTone(structure.compareTotal - structure.baseTotal),
                      )}
                    >
                      {structure.compareTotal === structure.baseTotal
                        ? '—'
                        : signedMoneyCompact(structure.compareTotal - structure.baseTotal)}
                    </p>
                    <p
                      className={cn(
                        'text-[10px] tabular-nums',
                        deltaTone(compareCount - baseCount),
                      )}
                    >
                      {compareCount === baseCount
                        ? '0 шт.'
                        : `${signedCount(compareCount - baseCount)} шт.`}
                    </p>
                  </td>
                ) : null}
              </tr>
            </tfoot>
          </table>
        </div>
        )
      ) : null}
    </Card>
  );
}

export function CompareAnomaliesCard({
  anomalies,
}: {
  anomalies: readonly ContractAmountAnomaly[];
}) {
  const [open, setOpen] = useState(false);
  return (
    <Card className="min-w-0">
      <CardHeader className="border-b border-line/70">
        <div>
          <CardTitle>Резкие изменения сумм</CardTitle>
          <CardDescription>
            Договоры с изменением стоимости или оплаты от 100 000 ₽ или от 20%
          </CardDescription>
        </div>
      </CardHeader>
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        aria-expanded={open}
        className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left transition-colors hover:bg-surface-2/40 sm:px-5"
      >
        <span className="inline-flex items-center gap-1.5 text-[12px] font-medium text-ink-soft">
          {open ? <ChevronDown size={15} /> : <ChevronRight size={15} />}
          {anomalies.length > 0
            ? `Изменений: ${formatNumber(anomalies.length)}`
            : 'Резких изменений нет'}
        </span>
      </button>
      {!open ? null : anomalies.length === 0 ? (
        <p className="border-t border-line/70 px-4 py-5 text-[12px] text-muted sm:px-5">
          Резких изменений сумм между выбранными датами не обнаружено.
        </p>
      ) : (
        <div className="max-h-[420px] overflow-auto border-t border-line/70">
          <table className="w-full min-w-[640px] border-separate border-spacing-0 text-[12px]">
            <thead>
              <tr>
                <th className="sticky top-0 z-10 border-b border-line bg-surface-2/95 px-3 py-2 text-left text-[10px] font-semibold uppercase tracking-[0.08em] text-muted">
                  Договор
                </th>
                <th className="sticky top-0 z-10 border-b border-line bg-surface-2/95 px-3 py-2 text-left text-[10px] font-semibold uppercase tracking-[0.08em] text-muted">
                  Показатель
                </th>
                <th className="sticky top-0 z-10 border-b border-line bg-surface-2/95 px-3 py-2 text-right text-[10px] font-semibold uppercase tracking-[0.08em] text-muted">
                  Было
                </th>
                <th className="sticky top-0 z-10 border-b border-line bg-surface-2/95 px-3 py-2 text-right text-[10px] font-semibold uppercase tracking-[0.08em] text-muted">
                  Стало
                </th>
                <th className="sticky top-0 z-10 border-b border-line bg-surface-2/95 px-3 py-2 text-right text-[10px] font-semibold uppercase tracking-[0.08em] text-muted">
                  Изменение
                </th>
              </tr>
            </thead>
            <tbody>
              {anomalies.map((item) => (
                <tr key={item.key} className="hover:bg-surface-2/40">
                  <td className="max-w-[280px] border-b border-line/60 px-3 py-2">
                    <p className="truncate font-medium text-ink" title={item.title}>
                      {item.title}
                    </p>
                    <p className="mt-0.5 truncate text-[10px] text-muted" title={item.detail}>
                      {item.detail}
                    </p>
                  </td>
                  <td className="border-b border-line/60 px-3 py-2 text-ink-soft">
                    {item.fieldLabel}
                  </td>
                  <td
                    className="border-b border-line/60 px-3 py-2 text-right tabular-nums text-ink-soft"
                    title={formatMoney(item.baseValue)}
                  >
                    {formatMoneyCompact(item.baseValue)}
                  </td>
                  <td
                    className="border-b border-line/60 px-3 py-2 text-right tabular-nums text-ink"
                    title={formatMoney(item.compareValue)}
                  >
                    {formatMoneyCompact(item.compareValue)}
                  </td>
                  <td className="border-b border-line/60 px-3 py-2 text-right">
                    <p className={cn('font-medium tabular-nums', deltaTone(item.delta))}>
                      {signedMoneyCompact(item.delta)}
                    </p>
                    <p className={cn('text-[10px] tabular-nums', deltaTone(item.delta))}>
                      {signedPercent(item.percent)}
                    </p>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Card>
  );
}

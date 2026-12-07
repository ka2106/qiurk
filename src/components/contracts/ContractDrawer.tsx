import { useEffect, type ReactNode } from 'react';
import { useQiurkData } from '../../hooks/useQiurkData';
import { cn } from '../../lib/cn';
import { formatDate, formatMoney, formatNumber } from '../../lib/format';
import { statusLabel, statusTone } from '../../lib/status';
import type { DogovorRow } from '../../types/qiurk';
import { Badge } from '../ui/Badge';
import { Button } from '../ui/Button';
import { Drawer } from '../ui/Drawer';
import { ErrorNotice, Skeleton } from '../ui/Feedback';

const tableClass = 'w-full min-w-[520px] border-separate border-spacing-0 text-[12px]';
const thClass =
  'border-b border-line bg-surface-2/70 px-2.5 py-2 text-left text-[10px] font-semibold uppercase tracking-[0.06em] text-muted';
const tdClass = 'border-b border-line/60 px-2.5 py-2 align-top text-ink-soft';

function sumOf<T>(rows: T[], getValue: (row: T) => number | null): number {
  return rows.reduce((sum, row) => sum + (getValue(row) ?? 0), 0);
}

function InfoRow({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="grid grid-cols-[120px_1fr] gap-3 py-1.5 sm:grid-cols-[150px_1fr]">
      <dt className="text-[11px] uppercase tracking-[0.06em] text-muted">{label}</dt>
      <dd className="min-w-0 break-words text-[13px] text-ink">{children}</dd>
    </div>
  );
}

function MoneyTile({ label, value, tone }: { label: string; value: string; tone?: string }) {
  return (
    <div className="rounded-xl border border-line bg-surface-2/60 px-3 py-2.5">
      <p className="text-[10px] font-medium uppercase tracking-[0.08em] text-muted">{label}</p>
      <p className={cn('mt-1 text-[15px] font-semibold tabular-nums text-ink', tone)}>{value}</p>
    </div>
  );
}

interface SectionProps {
  title: string;
  count: number;
  sum?: number;
  loading: boolean;
  empty: boolean;
  children: ReactNode;
}

function Section({ title, count, sum, loading, empty, children }: SectionProps) {
  return (
    <section>
      <div className="mb-2 flex flex-wrap items-baseline justify-between gap-2">
        <h3 className="text-[11px] font-semibold uppercase tracking-[0.1em] text-muted">{title}</h3>
        <span className="text-[11px] text-muted">
          {formatNumber(count)} шт.{sum !== undefined ? ` · ${formatMoney(sum)}` : ''}
        </span>
      </div>
      {loading ? (
        <Skeleton className="h-16 w-full" />
      ) : empty ? (
        <p className="rounded-xl border border-dashed border-line px-3 py-4 text-center text-xs text-muted">
          Нет записей
        </p>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-line">{children}</div>
      )}
    </section>
  );
}

function DocumentTable({ rows, current }: { rows: DogovorRow[]; current: DogovorRow }) {
  return (
    <table className={tableClass}>
      <thead>
        <tr>
          <th className={thClass}>Документ</th>
          <th className={thClass}>Дата</th>
          <th className={cn(thClass, 'text-right')}>Стоимость</th>
          <th className={cn(thClass, 'text-right')}>Оплачено</th>
          <th className={thClass}>Статус</th>
        </tr>
      </thead>
      <tbody>
        {rows.map((row) => (
          <tr
            key={`${row.idA}-${row.idH}`}
            className={row.idH === current.idH ? 'bg-accent-soft/50' : undefined}
          >
            <td className={tdClass}>{row.contract || '—'}</td>
            <td className={cn(tdClass, 'whitespace-nowrap')}>{formatDate(row.date)}</td>
            <td className={cn(tdClass, 'text-right tabular-nums')}>{formatMoney(row.cost)}</td>
            <td className={cn(tdClass, 'text-right tabular-nums')}>{formatMoney(row.paid)}</td>
            <td className={tdClass}>
              <Badge tone={statusTone(row.statusA)}>{statusLabel(row.statusA)}</Badge>
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

export interface ContractDrawerProps {
  idA: number | null;
  idH: number | null;
  onClose: () => void;
}

export function ContractDrawer({ idA, idH, onClose }: ContractDrawerProps) {
  const { indices, relatedState, relatedError, ensureRelated } = useQiurkData();

  const contractRows = idA !== null ? (indices.dogovory.get(idA) ?? []) : [];
  const current = contractRows.find((row) => row.idH === idH) ?? contractRows[0];

  const ks2Rows = idA !== null ? (indices.ks2.get(idA) ?? []) : [];
  const updRows = idA !== null ? (indices.upd.get(idA) ?? []) : [];
  const goRows = idA !== null ? (indices.go.get(idA) ?? []) : [];
  const oplatyRows = idA !== null ? (indices.oplaty.get(idA) ?? []) : [];

  const loading = relatedState === 'loading' || relatedState === 'idle';
  const ks2Sum = sumOf(ks2Rows, (row) => row.sumKs);
  const updSum = sumOf(updRows, (row) => row.sumUpd);
  const oplatySum = sumOf(oplatyRows, (row) => row.amount);

  const open = idA !== null && Boolean(current);

  useEffect(() => {
    if (open) void ensureRelated();
  }, [open, ensureRelated]);

  return (
    <Drawer
      open={open}
      onClose={onClose}
      title={current ? current.contract || `Договор idA ${current.idA}` : 'Договор'}
      subtitle={
        current ? `${current.object || 'Объект не указан'} · idA ${current.idA}` : undefined
      }
    >
      {current ? (
        <div className="space-y-6">
          {relatedState === 'error' ? (
            <ErrorNotice
              title="Связанные данные недоступны"
              description={relatedError ?? undefined}
              action={
                <Button size="sm" onClick={() => void ensureRelated()}>
                  Повторить
                </Button>
              }
            />
          ) : null}

          <div className="flex flex-wrap items-center gap-2">
            <Badge tone={statusTone(current.statusA)}>{statusLabel(current.statusA)}</Badge>
            {current.statusWork ? <Badge>{current.statusWork}</Badge> : null}
            <span className="text-[11px] text-muted">
              Документов по договору: {formatNumber(contractRows.length)}
            </span>
          </div>

          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            <MoneyTile label="Стоимость" value={formatMoney(current.cost)} />
            <MoneyTile label="Оплачено" value={formatMoney(current.paid)} />
            <MoneyTile
              label="Остаток"
              value={formatMoney((current.cost ?? 0) - (current.paid ?? 0))}
              tone={
                current.cost !== null && current.paid !== null && current.paid > current.cost
                  ? 'text-warning'
                  : undefined
              }
            />
            <MoneyTile label="id H" value={String(current.idH)} />
          </div>

          <section className="rounded-xl border border-line bg-surface-2/40 px-3 py-2 sm:px-4">
            <dl className="divide-y divide-line/70">
              <InfoRow label="Объект">{current.object || '—'}</InfoRow>
              <InfoRow label="Работа">{current.work || '—'}</InfoRow>
              <InfoRow label="Подрядчик">{current.contractor || '—'}</InfoRow>
              <InfoRow label="Договор">{current.contract || '—'}</InfoRow>
              <InfoRow label="Дата">{formatDate(current.date)}</InfoRow>
              <InfoRow label="Отчёт">{current.report || '—'}</InfoRow>
            </dl>
          </section>

          <Section
            title="Документы по договору"
            count={contractRows.length}
            loading={false}
            empty={false}
          >
            <DocumentTable rows={contractRows} current={current} />
          </Section>

          <Section
            title="КС2"
            count={ks2Rows.length}
            sum={ks2Sum}
            loading={loading}
            empty={ks2Rows.length === 0}
          >
            <table className={tableClass}>
              <thead>
                <tr>
                  <th className={thClass}>№</th>
                  <th className={thClass}>Дата</th>
                  <th className={cn(thClass, 'text-right')}>Сумма</th>
                  <th className={thClass}>Статус</th>
                </tr>
              </thead>
              <tbody>
                {ks2Rows.map((row) => (
                  <tr key={`${row.idH}-${row.ksNum}`}>
                    <td className={tdClass}>{row.ksNum || '—'}</td>
                    <td className={cn(tdClass, 'whitespace-nowrap')}>{formatDate(row.dateKs)}</td>
                    <td className={cn(tdClass, 'text-right tabular-nums')}>
                      {formatMoney(row.sumKs)}
                    </td>
                    <td className={tdClass}>
                      <Badge tone={statusTone(row.status)}>{statusLabel(row.status)}</Badge>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Section>

          <Section
            title="УПД"
            count={updRows.length}
            sum={updSum}
            loading={loading}
            empty={updRows.length === 0}
          >
            <table className={tableClass}>
              <thead>
                <tr>
                  <th className={thClass}>№</th>
                  <th className={thClass}>Дата</th>
                  <th className={cn(thClass, 'text-right')}>Сумма</th>
                </tr>
              </thead>
              <tbody>
                {updRows.map((row) => (
                  <tr key={`${row.idH}-${row.updNum}`}>
                    <td className={tdClass}>{row.updNum || '—'}</td>
                    <td className={cn(tdClass, 'whitespace-nowrap')}>{formatDate(row.dateUpd)}</td>
                    <td className={cn(tdClass, 'text-right tabular-nums')}>
                      {formatMoney(row.sumUpd)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Section>

          <Section
            title="ГО"
            count={goRows.length}
            loading={loading}
            empty={goRows.length === 0}
          >
            <table className={tableClass}>
              <thead>
                <tr>
                  <th className={thClass}>Отчёт</th>
                  <th className={thClass}>Статус</th>
                  <th className={thClass}>Дата</th>
                </tr>
              </thead>
              <tbody>
                {goRows.map((row, index) => (
                  <tr key={`${row.idH ?? row.idA}-${index}`}>
                    <td className={tdClass}>{row.report || row.reportA || '—'}</td>
                    <td className={tdClass}>{row.statusWork || '—'}</td>
                    <td className={cn(tdClass, 'whitespace-nowrap')}>
                      {formatDate(row.dateReport)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Section>

          <Section
            title="Оплаты"
            count={oplatyRows.length}
            sum={oplatySum}
            loading={loading}
            empty={oplatyRows.length === 0}
          >
            <table className={tableClass}>
              <thead>
                <tr>
                  <th className={thClass}>Дата</th>
                  <th className={cn(thClass, 'text-right')}>Сумма</th>
                  <th className={thClass}>Назначение</th>
                  <th className={thClass}>Статус</th>
                </tr>
              </thead>
              <tbody>
                {oplatyRows.map((row, index) => (
                  <tr key={`${row.idH ?? row.date}-${index}`}>
                    <td className={cn(tdClass, 'whitespace-nowrap')}>{formatDate(row.date)}</td>
                    <td className={cn(tdClass, 'text-right tabular-nums')}>
                      {formatMoney(row.amount)}
                    </td>
                    <td className={tdClass}>{row.purpose || '—'}</td>
                    <td className={tdClass}>
                      <Badge tone={statusTone(row.status)}>{statusLabel(row.status)}</Badge>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Section>
        </div>
      ) : null}
    </Drawer>
  );
}

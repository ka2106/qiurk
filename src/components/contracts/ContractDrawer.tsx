import { useEffect, useState, type ReactNode } from 'react';
import { Banknote, ClipboardList, FileCheck2, FileText } from 'lucide-react';
import { useQiurkData } from '../../hooks/useQiurkData';
import { cn } from '../../lib/cn';
import { formatDate, formatMoney, formatMoneyCompact, formatNumber } from '../../lib/format';
import { extractLinks, stripLinks } from '../../lib/links';
import { statusGroupOf, statusLabel, statusTone } from '../../lib/status';
import type { DogovorRow } from '../../types/qiurk';
import { Badge } from '../ui/Badge';
import { Button } from '../ui/Button';
import { Drawer } from '../ui/Drawer';
import { ErrorNotice } from '../ui/Feedback';
import { CollapsibleStatsSection } from '../ui/CollapsibleStatsSection';
import { LinkifiedText } from '../ui/LinkifiedText';
import { sortByState, useSortState } from '../../lib/sort';
import { buildPaymentPurposeStats, type SectionStat } from '../../lib/sectionStats';
import { SortableTh } from '../ui/SortableTh';

const tableClass = 'w-full table-fixed border-separate border-spacing-0 text-[12px]';
const thClass =
  'whitespace-nowrap border-b border-line bg-surface-2/70 px-2 py-2 text-left text-[10px] font-semibold uppercase tracking-[0.06em] text-muted';
const tdClass = 'border-b border-line/60 px-2 py-2 align-top text-ink-soft';

function sumOf<T>(rows: T[], getValue: (row: T) => number | null): number {
  return rows.reduce((sum, row) => sum + (getValue(row) ?? 0), 0);
}

function sortByDateAsc<T>(rows: T[], getDate: (row: T) => string): T[] {
  return [...rows].sort((a, b) => {
    const dateA = (getDate(a) || '').trim();
    const dateB = (getDate(b) || '').trim();
    if (!dateA && !dateB) return 0;
    if (!dateA) return 1;
    if (!dateB) return -1;
    return dateA.localeCompare(dateB);
  });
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

function ContractLink({ text, url }: { text: string; url?: string }) {
  if (!text) return <>—</>;
  if (url) {
    return (
      <a
        href={url}
        target="_blank"
        rel="noopener noreferrer"
        title={url}
        className="break-all text-accent underline decoration-accent/40 underline-offset-2 transition-colors hover:decoration-accent"
      >
        {stripLinks(text) || text}
      </a>
    );
  }
  return <LinkifiedText text={text} />;
}

function DocumentTable({ rows, current }: { rows: DogovorRow[]; current: DogovorRow }) {
  const { sort, toggle } = useSortState<'contract' | 'date' | 'cost' | 'status'>('date', false);
  const sortedRows = sortByState(rows, sort, (row, key) => {
    if (key === 'contract') return stripLinks(row.contract) || row.contract;
    if (key === 'date') return row.date;
    if (key === 'cost') return row.cost;
    return row.statusA;
  });

  return (
    <table className={tableClass}>
      <colgroup>
        <col />
        <col style={{ width: 96 }} />
        <col style={{ width: 132 }} />
        <col style={{ width: 156 }} />
      </colgroup>
      <thead>
        <tr>
          <SortableTh label="Документ" sortKey="contract" sort={sort} onSort={toggle} className={thClass} />
          <SortableTh label="Дата" sortKey="date" sort={sort} onSort={toggle} className={thClass} />
          <SortableTh
            label="Стоимость"
            sortKey="cost"
            sort={sort}
            onSort={toggle}
            className={thClass}
            alignRight
          />
          <SortableTh label="Статус" sortKey="status" sort={sort} onSort={toggle} className={thClass} />
        </tr>
      </thead>
      <tbody>
        {sortedRows.map((row) => (
          <tr
            key={`${row.idA}-${row.idH}`}
            className={row.idH === current.idH ? 'bg-accent-soft/50' : undefined}
          >
            <td className={cn(tdClass, 'break-words')}>
              <ContractLink text={row.contract} url={row.contractUrl} />
            </td>
            <td className={cn(tdClass, 'whitespace-nowrap tabular-nums')}>
              {formatDate(row.date)}
            </td>
            <td className={cn(tdClass, 'whitespace-nowrap text-right tabular-nums')}>
              {formatMoney(row.cost)}
            </td>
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
  onBack?: () => void;
  onOpenObject?: (value: string) => void;
  onOpenContractor?: (value: string) => void;
}

export function ContractDrawer({
  idA,
  idH,
  onClose,
  onBack,
  onOpenObject,
  onOpenContractor,
}: ContractDrawerProps) {
  const [openSections, setOpenSections] = useState<Set<string>>(new Set());

  function handleSectionOpen(key: string, open: boolean) {
    setOpenSections((previous) => {
      const next = new Set(previous);
      if (open) next.add(key);
      else next.delete(key);
      return next;
    });
  }
  const { indices, relatedState, relatedError, ensureRelated } = useQiurkData();

  const contractRows = sortByDateAsc(
    idA !== null ? (indices.dogovory.get(idA) ?? []) : [],
    (row) => row.date,
  );
  const current = contractRows.find((row) => row.idH === idH) ?? contractRows[0];

  const ks2Rows = sortByDateAsc(
    idA !== null ? (indices.ks2.get(idA) ?? []) : [],
    (row) => row.dateKs,
  );
  const updRows = idA !== null ? (indices.upd.get(idA) ?? []) : [];
  const oplatyRows = sortByDateAsc(
    idA !== null ? (indices.oplaty.get(idA) ?? []) : [],
    (row) => row.date,
  );

  const loading = relatedState === 'loading' || relatedState === 'idle';
  const ks2Sum = sumOf(ks2Rows, (row) => row.sumKs);
  const updSum = sumOf(updRows, (row) => row.sumUpd);
  const closedSum = ks2Sum + updSum;
  const toClose = (current?.paid ?? 0) - closedSum;
  const oplatySum = sumOf(oplatyRows, (row) => row.amount);

  const docActive = contractRows.filter((row) => statusGroupOf(row.statusA) === 'active').length;
  const docReSigned = contractRows.filter((row) => statusGroupOf(row.statusA) === 're-signed').length;

  const isKs2Paid = (row: (typeof ks2Rows)[number]) =>
    String(row.status ?? '').trim().toLowerCase() === 'оплачено';
  const isKs2Waiting = (row: (typeof ks2Rows)[number]) =>
    String(row.status ?? '').trim().toLowerCase() === 'ожидаем кс';
  const ks2PaidRows = ks2Rows.filter(isKs2Paid);
  const ks2WaitingRows = ks2Rows.filter(isKs2Waiting);
  const ks2WorkRows = ks2Rows.filter((row) => !isKs2Paid(row) && !isKs2Waiting(row));
  const ks2PaidSum = sumOf(ks2PaidRows, (row) => row.sumKs);
  const ks2WaitingSum = sumOf(ks2WaitingRows, (row) => row.sumKs);
  const ks2WorkSum = sumOf(ks2WorkRows, (row) => row.sumKs);

  const documentStats: SectionStat[] = [
    { label: 'Документов', value: formatNumber(contractRows.length), hint: 'всего' },
    { label: 'Актуальных', value: formatNumber(docActive), hint: 'законтрактовано' },
    { label: 'Переподписанных', value: formatNumber(docReSigned) },
    { label: 'Стоимость договора', value: formatMoney(current?.cost) },
  ];

  const ks2Stats: SectionStat[] = [
    { label: 'Актов', value: formatNumber(ks2Rows.length), hint: formatMoneyCompact(ks2Sum) },
    {
      label: 'Оплачено',
      value: formatNumber(ks2PaidRows.length),
      hint: formatMoneyCompact(ks2PaidSum),
    },
    {
      label: 'В работе',
      value: formatNumber(ks2WorkRows.length),
      hint: formatMoneyCompact(ks2WorkSum),
    },
    {
      label: 'Ожидают КС',
      value: formatNumber(ks2WaitingRows.length),
      hint: formatMoneyCompact(ks2WaitingSum),
    },
  ];

  const updStats: SectionStat[] = [
    { label: 'Документов', value: formatNumber(updRows.length), hint: 'всего' },
    { label: 'Сумма', value: formatMoney(updSum) },
  ];

  const oplatyStats = buildPaymentPurposeStats(oplatyRows, oplatySum);

  const ks2Sort = useSortState<'num' | 'date' | 'sum' | 'status'>('date', false);
  const updSort = useSortState<'num' | 'date' | 'sum'>('date', false);
  const oplatySort = useSortState<'date' | 'amount' | 'purpose' | 'status'>('date', false);
  const ks2Sorted = sortByState(ks2Rows, ks2Sort.sort, (row, key) => {
    if (key === 'num') return row.ksNum;
    if (key === 'date') return row.dateKs;
    if (key === 'sum') return row.sumKs;
    return row.status;
  });
  const updSorted = sortByState(updRows, updSort.sort, (row, key) => {
    if (key === 'num') return row.updNum;
    if (key === 'date') return row.dateUpd;
    return row.sumUpd;
  });
  const oplatySorted = sortByState(oplatyRows, oplatySort.sort, (row, key) => {
    if (key === 'date') return row.date;
    if (key === 'amount') return row.amount;
    if (key === 'purpose') return row.purpose;
    return row.status;
  });

  const open = idA !== null && Boolean(current);

  useEffect(() => {
    if (open) void ensureRelated();
  }, [open, ensureRelated]);

  return (
    <Drawer
      open={open}
      onClose={onClose}
      onBack={onBack}
      expanded={openSections.size > 0}
      title={current ? stripLinks(current.contract) || 'Договор' : 'Договор'}
      subtitle={current ? current.object || 'Объект не указан' : undefined}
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
            <MoneyTile label="Закрыто" value={loading ? '…' : formatMoney(closedSum)} />
            <MoneyTile
              label="К закрытию"
              value={loading ? '…' : formatMoney(toClose)}
              tone={!loading && toClose < 0 ? 'text-warning' : undefined}
            />
          </div>

          <section className="rounded-xl border border-line bg-surface-2/40 px-3 py-2 sm:px-4">
            <dl className="divide-y divide-line/70">
              <InfoRow label="Объект">
                {current.object ? (
                  onOpenObject ? (
                    <button
                      type="button"
                      title="Открыть карточку объекта"
                      onClick={() => onOpenObject(current.object)}
                      className="break-words text-left text-accent underline decoration-accent/40 underline-offset-2 transition-colors hover:decoration-accent"
                    >
                      {current.object}
                    </button>
                  ) : (
                    current.object
                  )
                ) : (
                  '—'
                )}
              </InfoRow>
              <InfoRow label="Работа">{current.work || '—'}</InfoRow>
              <InfoRow label="Подрядчик">
                {current.contractor ? (
                  onOpenContractor ? (
                    <button
                      type="button"
                      title="Открыть карточку подрядчика"
                      onClick={() => onOpenContractor(current.contractor)}
                      className="break-words text-left text-accent underline decoration-accent/40 underline-offset-2 transition-colors hover:decoration-accent"
                    >
                      {current.contractor}
                    </button>
                  ) : (
                    current.contractor
                  )
                ) : (
                  '—'
                )}
              </InfoRow>
              <InfoRow label="Договор">
                <ContractLink text={current.contract} url={current.contractUrl} />
              </InfoRow>
              <InfoRow label="Дата">{formatDate(current.date)}</InfoRow>
            </dl>
          </section>

          <CollapsibleStatsSection
            onOpenChange={(open) => handleSectionOpen('documents', open)}
            title="Документы по договору"
            icon={FileText}
            tone="bg-accent-soft text-accent"
            stats={documentStats}
            loading={false}
            empty={false}
          >
            <DocumentTable rows={contractRows} current={current} />
          </CollapsibleStatsSection>

          <CollapsibleStatsSection
            onOpenChange={(open) => handleSectionOpen('ks2', open)}
            title="КС2"
            icon={ClipboardList}
            tone="bg-info-soft text-info"
            stats={ks2Stats}
            loading={loading}
            empty={ks2Rows.length === 0}
          >
            <table className={tableClass}>
              <colgroup>
                <col style={{ width: '12%' }} />
                <col style={{ width: '20%' }} />
                <col style={{ width: '30%' }} />
                <col style={{ width: '38%' }} />
              </colgroup>
              <thead>
                <tr>
                  <SortableTh label="№" sortKey="num" sort={ks2Sort.sort} onSort={ks2Sort.toggle} className={thClass} />
                  <SortableTh label="Дата" sortKey="date" sort={ks2Sort.sort} onSort={ks2Sort.toggle} className={thClass} />
                  <SortableTh
                    label="Сумма"
                    sortKey="sum"
                    sort={ks2Sort.sort}
                    onSort={ks2Sort.toggle}
                    className={thClass}
                    alignRight
                  />
                  <SortableTh
                    label="Статус"
                    sortKey="status"
                    sort={ks2Sort.sort}
                    onSort={ks2Sort.toggle}
                    className={thClass}
                    alignRight
                  />
                </tr>
              </thead>
              <tbody>
                {ks2Sorted.map((row) => {
                  const link = row.linkUrl || extractLinks(row.payment)[0];
                  return (
                    <tr key={`${row.idH}-${row.ksNum}`}>
                      <td className={cn(tdClass, 'whitespace-nowrap')}>
                        {row.ksNum ? (
                          link ? (
                            <a
                              href={link}
                              target="_blank"
                              rel="noopener noreferrer"
                              title={link}
                              className="text-accent underline decoration-accent/40 underline-offset-2 transition-colors hover:decoration-accent"
                            >
                              {row.ksNum}
                            </a>
                          ) : (
                            row.ksNum
                          )
                        ) : (
                          '—'
                        )}
                      </td>
                      <td className={cn(tdClass, 'whitespace-nowrap tabular-nums')}>
                        {formatDate(row.dateKs)}
                      </td>
                      <td className={cn(tdClass, 'whitespace-nowrap text-right tabular-nums')}>
                        {formatMoney(row.sumKs)}
                      </td>
                      <td className={cn(tdClass, 'text-right')}>
                        <Badge tone={statusTone(row.status)}>{statusLabel(row.status)}</Badge>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </CollapsibleStatsSection>

          <CollapsibleStatsSection
            onOpenChange={(open) => handleSectionOpen('upd', open)}
            title="УПД"
            icon={FileCheck2}
            tone="bg-success-soft text-success"
            stats={updStats}
            loading={loading}
            empty={updRows.length === 0}
          >
            <table className={tableClass}>
              <colgroup>
                <col style={{ width: '28%' }} />
                <col style={{ width: '24%' }} />
                <col />
              </colgroup>
              <thead>
                <tr>
                  <SortableTh label="№" sortKey="num" sort={updSort.sort} onSort={updSort.toggle} className={thClass} />
                  <SortableTh label="Дата" sortKey="date" sort={updSort.sort} onSort={updSort.toggle} className={thClass} />
                  <SortableTh
                    label="Сумма"
                    sortKey="sum"
                    sort={updSort.sort}
                    onSort={updSort.toggle}
                    className={thClass}
                    alignRight
                  />
                </tr>
              </thead>
              <tbody>
                {updSorted.map((row) => (
                  <tr key={`${row.idH}-${row.updNum}`}>
                    <td className={cn(tdClass, 'whitespace-nowrap')}>{row.updNum || '—'}</td>
                    <td className={cn(tdClass, 'whitespace-nowrap tabular-nums')}>
                      {formatDate(row.dateUpd)}
                    </td>
                    <td className={cn(tdClass, 'whitespace-nowrap text-right tabular-nums')}>
                      {formatMoney(row.sumUpd)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </CollapsibleStatsSection>

          <CollapsibleStatsSection
            onOpenChange={(open) => handleSectionOpen('oplaty', open)}
            title="Оплаты"
            icon={Banknote}
            tone="bg-warning-soft text-warning"
            stats={oplatyStats}
            loading={loading}
            empty={oplatyRows.length === 0}
          >
            <table className={tableClass}>
              <colgroup>
                <col style={{ width: 96 }} />
                <col style={{ width: 132 }} />
                <col />
                <col style={{ width: 150 }} />
              </colgroup>
              <thead>
                <tr>
                  <SortableTh label="Дата" sortKey="date" sort={oplatySort.sort} onSort={oplatySort.toggle} className={thClass} />
                  <SortableTh
                    label="Сумма"
                    sortKey="amount"
                    sort={oplatySort.sort}
                    onSort={oplatySort.toggle}
                    className={thClass}
                    alignRight
                  />
                  <SortableTh label="Назначение" sortKey="purpose" sort={oplatySort.sort} onSort={oplatySort.toggle} className={thClass} />
                  <SortableTh label="Статус" sortKey="status" sort={oplatySort.sort} onSort={oplatySort.toggle} className={thClass} />
                </tr>
              </thead>
              <tbody>
                {oplatySorted.map((row, index) => (
                  <tr key={`${row.idH ?? row.date}-${index}`}>
                    <td className={cn(tdClass, 'whitespace-nowrap tabular-nums')}>
                      {formatDate(row.date)}
                    </td>
                    <td className={cn(tdClass, 'whitespace-nowrap text-right tabular-nums')}>
                      {formatMoney(row.amount)}
                    </td>
                    <td className={cn(tdClass, 'break-words')}>{row.purpose || '—'}</td>
                    <td className={tdClass}>
                      <Badge tone={statusTone(row.status)}>{statusLabel(row.status)}</Badge>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </CollapsibleStatsSection>
        </div>
      ) : null}
    </Drawer>
  );
}

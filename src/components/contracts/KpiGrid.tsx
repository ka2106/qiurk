import {
  Banknote,
  CircleDollarSign,
  FileText,
  PieChart,
  Wallet,
} from 'lucide-react';
import type { KpiSummary } from '../../data/selectors';
import { formatMoney, formatMoneyCompact, formatNumber, formatPercent } from '../../lib/format';
import { StatCard } from '../ui/StatCard';

export function KpiGrid({ kpi, loading }: { kpi: KpiSummary; loading: boolean }) {
  return (
    <section aria-label="Ключевые показатели" className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-[11px] font-semibold uppercase tracking-[0.14em] text-muted">
          Ключевые показатели
        </h2>
        <span className="text-[11px] text-muted">по текущей выборке</span>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-5">
        <StatCard
          label="Договоров"
          value={formatNumber(kpi.contractedUnique)}
          hint="законтрактованные, стоимость > 0"
          icon={FileText}
          tone="neutral"
          loading={loading}
        />
        <StatCard
          label="Сумма договоров"
          value={formatMoneyCompact(kpi.contractedCost)}
          valueTitle={formatMoney(kpi.contractedCost)}
          hint={`законтрактованных строк: ${formatNumber(kpi.contracted)}`}
          icon={Wallet}
          tone="accent"
          loading={loading}
        />
        <StatCard
          label="Оплачено"
          value={formatMoneyCompact(kpi.contractedPaid)}
          valueTitle={formatMoney(kpi.contractedPaid)}
          hint={`${formatPercent(kpi.paidShare)} от суммы договоров`}
          icon={Banknote}
          tone="success"
          loading={loading}
        />
        <StatCard
          label="Закрыто"
          value={formatMoneyCompact(kpi.closedSum)}
          valueTitle={formatMoney(kpi.closedSum)}
          hint={`${formatPercent(kpi.closureShare)} от оплат (КС2 + УПД)`}
          icon={PieChart}
          tone={kpi.closureShare >= 100 ? 'success' : 'accent'}
          loading={loading}
        />
        <StatCard
          label="Остаток к закрытию"
          value={formatMoneyCompact(kpi.remainder)}
          valueTitle={formatMoney(kpi.remainder)}
          hint="оплачено − (КС2 + УПД)"
          icon={CircleDollarSign}
          tone={kpi.remainder < 0 ? 'danger' : 'warning'}
          loading={loading}
        />
      </div>

      {!loading && kpi.totalRows > 0 && kpi.contracted === 0 ? (
        <p className="text-[11px] leading-4 text-muted">
          В выборке нет строк со статусом «законтрактован» — финансовые показатели считаются
          только по законтрактованным договорам.
        </p>
      ) : null}
    </section>
  );
}

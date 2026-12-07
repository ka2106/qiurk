import {
  Banknote,
  CircleDollarSign,
  FileCheck2,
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

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-6">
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
          label="Остаток к закрытию"
          value={formatMoneyCompact(kpi.remainder)}
          valueTitle={formatMoney(kpi.remainder)}
          hint="договоры − (КС2 + УПД)"
          icon={CircleDollarSign}
          tone={kpi.remainder < 0 ? 'danger' : 'warning'}
          loading={loading}
        />
        <StatCard
          label="Закрытие актами"
          value={formatPercent(kpi.closureShare)}
          hint="(КС2 + УПД) / договоры"
          icon={PieChart}
          tone={kpi.closureShare >= 100 ? 'success' : 'accent'}
          loading={loading}
        />
        <StatCard
          label="Договоров в выборке"
          value={formatNumber(kpi.totalRows)}
          hint={`${formatNumber(kpi.uniqueContracts)} уникальных id A · переподписано ${formatPercent(kpi.reSignedShare)}`}
          icon={FileText}
          tone="neutral"
          loading={loading}
        />
        <StatCard
          label="Покрытие ГО"
          value={formatPercent(kpi.goShare)}
          hint={`${formatNumber(kpi.goUniqueContracts)} из ${formatNumber(kpi.contractedUnique)} активных id A`}
          icon={FileCheck2}
          tone={kpi.goShare >= 100 ? 'success' : 'warning'}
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

import { Link } from 'react-router';
import { ChevronRight } from 'lucide-react';
import { contractsLink } from '../../lib/entityStats';
import { formatMoney, formatMoneyCompact, formatNumber, formatPercent, plural } from '../../lib/format';
import { cn } from '../../lib/cn';
import type { EntitySummaryRow } from '../../data/selectors';
import { Badge } from '../ui/Badge';
import { Card } from '../ui/Card';
import { Meter } from '../ui/Meter';
import { Tooltip } from '../ui/Tooltip';

export function EntityCard({
  row,
  kind,
  onOpen,
}: {
  row: EntitySummaryRow;
  kind: 'object' | 'contractor';
  onOpen: (name: string) => void;
}) {
  const entityLabel = kind === 'object' ? 'объекта' : 'подрядчика';

  return (
    <Card className="flex flex-col gap-3 p-4 transition-shadow hover:shadow-pop">
      <div className="flex items-start justify-between gap-2">
        <Tooltip content={`Открыть карточку ${entityLabel}: ${row.name}`}>
          <button
            type="button"
            onClick={() => onOpen(row.name)}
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
                row.remainder < 0 ? 'text-danger' : 'text-ink',
              )}
            >
              {formatMoneyCompact(row.remainder)}
            </span>
          </Tooltip>
        </span>
        <Tooltip content={`Открыть договоры ${entityLabel}: ${row.name}`}>
          <Link
            to={contractsLink(kind, row.name)}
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

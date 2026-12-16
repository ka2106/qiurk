import { FileText, Layers, MapPin, Users } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import type { TableRowStats } from '../../data/selectors';
import { cn } from '../../lib/cn';
import { formatNumber } from '../../lib/format';

const ITEMS: ReadonlyArray<{
  key: keyof TableRowStats;
  label: string;
  icon: LucideIcon;
  tone: string;
}> = [
  {
    key: 'contracts',
    label: 'Договоров',
    icon: FileText,
    tone: 'bg-accent-soft text-accent',
  },
  {
    key: 'contractors',
    label: 'Подрядчиков',
    icon: Users,
    tone: 'bg-success-soft text-success',
  },
  {
    key: 'objects',
    label: 'Объектов',
    icon: MapPin,
    tone: 'bg-info-soft text-info',
  },
  {
    key: 'works',
    label: 'Видов работ',
    icon: Layers,
    tone: 'bg-warning-soft text-warning',
  },
];

export function TableStats({ stats }: { stats: TableRowStats }) {
  return (
    <div className="grid grid-cols-2 gap-2.5 border-b border-line bg-gradient-to-r from-surface-2/60 via-surface to-surface-2/40 px-4 py-3 sm:grid-cols-4 sm:px-5">
      {ITEMS.map(({ key, label, icon: Icon, tone }) => (
        <div
          key={key}
          className="flex items-center gap-3 rounded-xl border border-line/70 bg-surface/85 px-3 py-2 shadow-sm backdrop-blur-sm transition-shadow hover:shadow-card"
        >
          <span
            className={cn('grid size-8 shrink-0 place-items-center rounded-lg', tone)}
            aria-hidden
          >
            <Icon size={15} />
          </span>
          <div className="min-w-0">
            <p className="truncate text-[10px] font-medium uppercase tracking-[0.08em] text-muted">
              {label}
            </p>
            <p className="text-[16px] font-semibold leading-tight tabular-nums text-ink">
              {formatNumber(stats[key])}
            </p>
          </div>
        </div>
      ))}
    </div>
  );
}

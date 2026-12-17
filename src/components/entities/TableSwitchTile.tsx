import type { LucideIcon } from 'lucide-react';
import { ChevronDown } from 'lucide-react';
import { cn } from '../../lib/cn';
import { formatNumber } from '../../lib/format';
import {
  tileContentClass,
  tileHintClass,
  tileIconClass,
  tileInteractiveClass,
  tileLabelClass,
  tileLabelRowClass,
  tileValueClass,
} from '../ui/tileStyles';

export function TableSwitchTile({
  label,
  value,
  icon: Icon,
  tone,
  active,
  onClick,
}: {
  label: string;
  value: number;
  icon: LucideIcon;
  tone: string;
  active: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      className={cn(
        tileInteractiveClass,
        active ? 'border-accent/60 bg-accent-soft/35' : 'border-line bg-surface',
      )}
    >
      <span className={cn(tileIconClass, tone)}>
        <Icon size={14} className="sm:hidden" />
        <Icon size={16} className="hidden sm:block" />
      </span>
      <span className={tileContentClass}>
        <span className={tileLabelRowClass}>
          <span className={cn(tileLabelClass, 'min-w-0 flex-1')}>{label}</span>
        </span>
        <span className={tileValueClass}>{formatNumber(value)}</span>
        <span className={tileHintClass}>{active ? 'таблица открыта' : 'открыть таблицу'}</span>
      </span>
      <ChevronDown
        size={15}
        className={cn(
          'mt-0.5 shrink-0 text-muted transition-transform duration-150 group-hover:text-accent',
          active && 'rotate-180 text-accent',
        )}
      />
    </button>
  );
}

import { Globe } from 'lucide-react';
import { useQiurkData } from '../../hooks/useQiurkData';
import { CIS_OBJECTS_LABEL } from '../../lib/cis';
import { cn } from '../../lib/cn';
import { Tooltip } from '../ui/Tooltip';

export function CisToggle() {
  const { excludeCis, toggleExcludeCis } = useQiurkData();
  const label = excludeCis
    ? `СНГ скрыт: из выборок исключены ${CIS_OBJECTS_LABEL}`
    : `Исключить из выборок ${CIS_OBJECTS_LABEL}`;

  return (
    <Tooltip content={label}>
      <button
        type="button"
        aria-pressed={excludeCis}
        onClick={toggleExcludeCis}
        aria-label={label}
        className={cn(
          'inline-flex shrink-0 items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-medium transition-colors',
          excludeCis
            ? 'border-accent bg-accent-soft text-accent'
            : 'border-line bg-surface text-muted hover:border-line-strong hover:text-ink',
        )}
      >
        <Globe size={14} />
        СНГ
      </button>
    </Tooltip>
  );
}

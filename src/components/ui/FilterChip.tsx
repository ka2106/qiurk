import { X } from 'lucide-react';
import { cn } from '../../lib/cn';
import { Tooltip } from './Tooltip';

export function FilterChip({
  label,
  onRemove,
  className,
}: {
  label: string;
  onRemove: () => void;
  className?: string;
}) {
  return (
    <Tooltip content={`Убрать фильтр: ${label}`}>
      <button
        type="button"
        aria-label={`Убрать фильтр: ${label}`}
        onClick={onRemove}
        className={cn(
          'inline-flex max-w-full items-center gap-1.5 rounded-full border border-accent/30 bg-accent-soft/70 px-2.5 py-1 text-[11px] font-medium text-accent transition-colors hover:border-accent/60 hover:bg-accent-soft',
          className,
        )}
      >
        <span className="max-w-[200px] truncate sm:max-w-[240px]">{label}</span>
        <X size={12} className="shrink-0 text-accent/70" />
      </button>
    </Tooltip>
  );
}

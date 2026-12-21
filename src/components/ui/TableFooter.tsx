import { Info } from 'lucide-react';
import { formatNumber } from '../../lib/format';
import { Tooltip } from './Tooltip';

export function TableFooter({
  shown,
  total,
  noun,
  hint,
}: {
  shown: number;
  total: number;
  noun: string;
  hint?: string;
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line bg-surface-2/35 px-4 py-2.5 text-meta text-muted sm:px-5">
      <span className="inline-flex items-center gap-1.5">
        <span className="rounded-full bg-surface-2 px-2 py-0.5 font-semibold tabular-nums text-ink">
          {formatNumber(shown)}
        </span>
        {noun} из {formatNumber(total)}
      </span>
      {hint ? (
        <Tooltip content={hint}>
          <button
            type="button"
            aria-label={hint}
            className="grid size-7 shrink-0 place-items-center rounded-lg text-muted transition-colors hover:bg-surface-2 hover:text-ink"
          >
            <Info size={14} />
          </button>
        </Tooltip>
      ) : null}
    </div>
  );
}

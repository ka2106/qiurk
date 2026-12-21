import { RotateCcw } from 'lucide-react';
import { formatNumber } from '../../lib/format';
import { Button } from './Button';

export function FilterResetButton({
  count,
  onClick,
  disabled,
}: {
  count: number;
  onClick: () => void;
  disabled?: boolean;
}) {
  return (
    <Button
      onClick={onClick}
      disabled={disabled ?? count === 0}
      variant={count > 0 ? 'soft' : 'secondary'}
      size="md"
      className="px-3.5 text-control"
    >
      <RotateCcw size={15} />
      Сбросить
      {count > 0 ? (
        <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-accent px-1.5 text-meta font-semibold leading-none tabular-nums text-on-accent">
          {formatNumber(count)}
        </span>
      ) : null}
    </Button>
  );
}

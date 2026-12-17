import { cn } from '../../lib/cn';

export function Meter({
  value,
  className,
  barClassName,
  thickness = 'sm',
}: {
  value: number;
  className?: string;
  barClassName?: string;
  thickness?: 'sm' | 'md';
}) {
  const width = Math.min(100, Math.max(0, value));

  return (
    <div
      aria-hidden
      className={cn(
        'w-full overflow-hidden rounded-full bg-surface-2',
        thickness === 'md' ? 'h-2.5' : 'h-1.5',
        className,
      )}
    >
      <div
        className={cn('h-full rounded-full bg-accent transition-[width]', barClassName)}
        style={{ width: `${width}%` }}
      />
    </div>
  );
}

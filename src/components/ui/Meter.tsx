import { cn } from '../../lib/cn';

export function Meter({
  value,
  className,
  barClassName,
}: {
  value: number;
  className?: string;
  barClassName?: string;
}) {
  const width = Math.min(100, Math.max(0, value));

  return (
    <div
      aria-hidden
      className={cn('h-1.5 w-full overflow-hidden rounded-full bg-surface-2', className)}
    >
      <div
        className={cn('h-full rounded-full bg-accent transition-[width]', barClassName)}
        style={{ width: `${width}%` }}
      />
    </div>
  );
}

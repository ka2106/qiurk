import { cn } from '../../lib/cn';

export function DeltaTriangle({
  direction,
  className,
}: {
  direction: 'up' | 'down';
  className?: string;
}) {
  return (
    <svg
      viewBox="0 0 12 12"
      aria-hidden
      className={cn(
        'size-2.5 shrink-0',
        direction === 'down' && 'rotate-180',
        className,
      )}
    >
      <path
        d="M6 2.2 11 9.8H1Z"
        fill="currentColor"
        stroke="currentColor"
        strokeWidth="1.2"
        strokeLinejoin="round"
      />
    </svg>
  );
}

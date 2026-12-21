import { cn } from '../../lib/cn';

export function LogoMark({ className }: { className?: string }) {
  return (
    <span
      aria-hidden
      className={cn(
        'grid size-10 shrink-0 place-items-center rounded-2xl bg-gradient-to-br from-accent to-accent-hover text-on-accent shadow-sm',
        className,
      )}
    >
      <svg viewBox="0 0 24 24" fill="none" className="size-5">
        <circle cx="10.5" cy="10.5" r="6.5" stroke="currentColor" strokeWidth="2.1" />
        <path
          d="M13.8 13.8 19 19"
          stroke="currentColor"
          strokeWidth="2.4"
          strokeLinecap="round"
        />
      </svg>
    </span>
  );
}

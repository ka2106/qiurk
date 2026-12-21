import type { LucideIcon } from 'lucide-react';
import type { ReactNode } from 'react';
import { cn } from '../../lib/cn';

export function FilterField({
  label,
  icon: Icon,
  children,
  className,
}: {
  label: string;
  icon: LucideIcon;
  children: ReactNode;
  className?: string;
}) {
  return (
    <div className={cn('flex min-w-0 flex-col gap-1', className)}>
      <span className="flex items-center gap-1.5 text-meta font-semibold uppercase tracking-label text-muted">
        <Icon size={12} className="shrink-0 text-muted" />
        {label}
      </span>
      {children}
    </div>
  );
}

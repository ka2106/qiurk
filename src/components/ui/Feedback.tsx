import type { ReactNode } from 'react';
import { Inbox, Loader2, TriangleAlert } from 'lucide-react';
import { cn } from '../../lib/cn';

export function Skeleton({ className }: { className?: string }) {
  return <div aria-hidden className={cn('animate-pulse rounded-lg bg-surface-2', className)} />;
}

export function Spinner({ className }: { className?: string }) {
  return <Loader2 aria-hidden className={cn('animate-spin', className)} size={16} />;
}

export interface EmptyStateProps {
  title: string;
  description?: string;
  icon?: ReactNode;
  className?: string;
}

export function EmptyState({ title, description, icon, className }: EmptyStateProps) {
  return (
    <div
      className={cn(
        'flex flex-col items-center justify-center gap-2 px-6 py-12 text-center',
        className,
      )}
    >
      <span className="grid size-11 place-items-center rounded-2xl bg-surface-2 text-muted">
        {icon ?? <Inbox size={20} />}
      </span>
      <p className="text-sm font-medium text-ink">{title}</p>
      {description ? <p className="max-w-sm text-xs text-muted">{description}</p> : null}
    </div>
  );
}

export interface ErrorNoticeProps {
  title?: string;
  description?: string;
  action?: ReactNode;
  className?: string;
}

export function ErrorNotice({
  title = 'Не удалось загрузить данные',
  description,
  action,
  className,
}: ErrorNoticeProps) {
  return (
    <div
      role="alert"
      className={cn(
        'flex flex-wrap items-start gap-3 rounded-xl border border-danger/25 bg-danger-soft px-4 py-3 text-sm text-danger',
        className,
      )}
    >
      <TriangleAlert size={18} className="mt-0.5 shrink-0" />
      <div className="min-w-0 flex-1">
        <p className="font-medium">{title}</p>
        {description ? <p className="mt-0.5 text-xs opacity-80">{description}</p> : null}
      </div>
      {action}
    </div>
  );
}

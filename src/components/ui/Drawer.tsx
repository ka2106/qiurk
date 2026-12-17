import { useEffect, useId, useRef, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { ArrowLeft, X } from 'lucide-react';
import { Button } from './Button';
import { Tooltip } from './Tooltip';
import { cn } from '../../lib/cn';

export interface DrawerProps {
  open: boolean;
  onClose: () => void;
  title: ReactNode;
  subtitle?: ReactNode;
  size?: 'compact' | 'wide';
  onBack?: () => void;
  children: ReactNode;
}

export function Drawer({
  open,
  onClose,
  title,
  subtitle,
  size = 'compact',
  onBack,
  children,
}: DrawerProps) {
  const titleId = useId();
  const closeRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;

    const previouslyFocused = document.activeElement as HTMLElement | null;
    const previousOverflow = document.body.style.overflow;
    const root = document.getElementById('root');
    document.body.style.overflow = 'hidden';
    closeRef.current?.focus();
    // Фон вне портала диалога делаем инертным, чтобы Tab/скринридер не уходили в приложение.
    root?.setAttribute('inert', '');
    root?.setAttribute('aria-hidden', 'true');

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        onClose();
        return;
      }

      if (event.key !== 'Tab') return;

      const focusable = panelRef.current?.querySelectorAll<HTMLElement>(
        'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
      );

      if (!focusable || focusable.length === 0) return;

      const first = focusable[0];
      const last = focusable[focusable.length - 1];

      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    }

    document.addEventListener('keydown', handleKeyDown);

    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      document.body.style.overflow = previousOverflow;
      root?.removeAttribute('inert');
      root?.removeAttribute('aria-hidden');
      previouslyFocused?.focus();
    };
  }, [open, onClose]);

  if (!open) return null;

  return createPortal(
    <div className="fixed inset-0 z-50 flex justify-end">
      <div
        aria-hidden
        className="absolute inset-0 animate-fade-in bg-[#060a12]/50 backdrop-blur-[2px]"
        onClick={onClose}
      />
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className={cn(
          'relative flex h-full w-full animate-drawer-in flex-col border-l border-line bg-surface shadow-pop',
          size === 'wide' ? 'max-w-[min(96vw,1100px)]' : 'max-w-[900px]',
        )}
      >
        <header className="flex min-h-16 items-center gap-2 border-b border-line px-4 py-3 sm:px-6">
          {onBack ? (
            <Tooltip content="Вернуться к предыдущей карточке">
              <Button
                variant="ghost"
                size="icon"
                onClick={onBack}
                aria-label="Вернуться к предыдущей карточке"
              >
                <ArrowLeft size={18} />
              </Button>
            </Tooltip>
          ) : null}
          <div className="min-w-0 flex-1">
            <h2 id={titleId} className="truncate text-base font-semibold text-ink">
              {title}
            </h2>
            {subtitle ? <div className="mt-0.5 truncate text-xs text-muted">{subtitle}</div> : null}
          </div>
          <Button
            ref={closeRef}
            variant="ghost"
            size="icon"
            onClick={onClose}
            aria-label="Закрыть карточку"
          >
            <X size={18} />
          </Button>
        </header>
        <div className="flex-1 overflow-y-auto px-4 py-5 sm:px-6">{children}</div>
      </div>
    </div>,
    document.body,
  );
}

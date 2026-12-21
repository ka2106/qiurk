import {
  useCallback,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { AlertTriangle, CheckCircle2, Info, X } from 'lucide-react';
import { cn } from '../../lib/cn';
import { ToastContext, type ToastTone } from './toastContext';

interface ToastItem {
  id: number;
  message: string;
  tone: ToastTone;
  closing: boolean;
}

const TONE_CLASSES: Record<ToastTone, string> = {
  success: 'border-success/30 bg-surface text-ink',
  error: 'border-danger/30 bg-surface text-ink',
  info: 'border-accent/25 bg-surface text-ink',
};

const TONE_ICONS: Record<ToastTone, typeof CheckCircle2> = {
  success: CheckCircle2,
  error: AlertTriangle,
  info: Info,
};

const TONE_ICON_CLASSES: Record<ToastTone, string> = {
  success: 'text-success',
  error: 'text-danger',
  info: 'text-accent',
};

const EXIT_MS = 160;

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const idRef = useRef(0);

  const dismiss = useCallback((id: number) => {
    setToasts((items) =>
      items.map((item) => (item.id === id ? { ...item, closing: true } : item)),
    );
    window.setTimeout(() => {
      setToasts((items) => items.filter((item) => item.id !== id));
    }, EXIT_MS);
  }, []);

  const notify = useCallback(
    (message: string, tone: ToastTone = 'info') => {
      const id = ++idRef.current;
      setToasts((items) => [...items.slice(-3), { id, message, tone, closing: false }]);
      window.setTimeout(() => dismiss(id), 5000);
    },
    [dismiss],
  );

  const value = useMemo(() => ({ notify }), [notify]);

  return (
    <ToastContext.Provider value={value}>
      {children}
      <div
        className="pointer-events-none fixed bottom-4 right-4 z-[100] flex w-[min(92vw,380px)] flex-col gap-2"
        role="status"
        aria-live="polite"
      >
        {toasts.map((toast) => {
          const Icon = TONE_ICONS[toast.tone];
          return (
            <div
              key={toast.id}
              className={cn(
                'pointer-events-auto flex items-start gap-2.5 rounded-xl border px-3.5 py-2.5 text-xs shadow-pop',
                toast.closing ? 'pointer-events-none animate-fade-out' : 'animate-fade-in',
                TONE_CLASSES[toast.tone],
              )}
            >
              <Icon size={15} className={cn('mt-0.5 shrink-0', TONE_ICON_CLASSES[toast.tone])} />
              <span className="min-w-0 flex-1 break-words leading-5">{toast.message}</span>
              <button
                type="button"
                aria-label="Закрыть уведомление"
                onClick={() => dismiss(toast.id)}
                className="grid size-7 shrink-0 place-items-center rounded-lg text-muted transition-colors hover:bg-surface-2 hover:text-ink"
              >
                <X size={13} />
              </button>
            </div>
          );
        })}
      </div>
    </ToastContext.Provider>
  );
}

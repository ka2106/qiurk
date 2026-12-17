import type { ReactNode } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import { ArrowLeft, X } from 'lucide-react';
import { cn } from '../../lib/cn';
import { Button } from './Button';
import { Tooltip } from './Tooltip';

export interface DrawerProps {
  open: boolean;
  onClose: () => void;
  title: ReactNode;
  subtitle?: ReactNode;
  size?: 'compact' | 'wide';
  onBack?: () => void;
  actions?: ReactNode;
  children: ReactNode;
}

export function Drawer({
  open,
  onClose,
  title,
  subtitle,
  size = 'compact',
  onBack,
  actions,
  children,
}: DrawerProps) {
  return (
    <Dialog.Root
      open={open}
      onOpenChange={(nextOpen) => {
        if (!nextOpen) onClose();
      }}
    >
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 animate-fade-in bg-[#060a12]/50 backdrop-blur-[2px]" />
        <Dialog.Content
          aria-describedby={undefined}
          className={cn(
            'fixed right-0 top-0 z-50 flex h-full w-full animate-drawer-in flex-col border-l border-line bg-surface shadow-pop outline-none',
            size === 'wide' ? 'sm:max-w-[min(96vw,1100px)]' : 'sm:max-w-[900px]',
          )}
        >
          <header className="flex min-h-16 shrink-0 items-center gap-2 border-b border-line px-3 py-3 sm:px-6">
            {onBack ? (
              <Tooltip content="Вернуться к предыдущей карточке">
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={onBack}
                  aria-label="Вернуться к предыдущей карточке"
                  className="shrink-0"
                >
                  <ArrowLeft size={18} />
                </Button>
              </Tooltip>
            ) : null}
            <div className="min-w-0 flex-1">
              <Dialog.Title className="truncate text-[15px] font-semibold text-ink sm:text-base">
                {title}
              </Dialog.Title>
              {subtitle ? <div className="mt-0.5 truncate text-xs text-muted">{subtitle}</div> : null}
            </div>
            {actions ? <div className="flex shrink-0 items-center gap-1.5">{actions}</div> : null}
            <Dialog.Close asChild>
              <Button variant="ghost" size="icon" aria-label="Закрыть карточку" className="shrink-0">
                <X size={18} />
              </Button>
            </Dialog.Close>
          </header>
          <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-3 py-4 sm:px-6 sm:py-5">
            {children}
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

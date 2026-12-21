import { cn } from '../../lib/cn';

export type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'soft';
export type ButtonSize = 'sm' | 'md' | 'icon';

const baseClass =
  'inline-flex select-none items-center font-medium transition-colors disabled:pointer-events-none disabled:opacity-50';

const variantStyles: Record<ButtonVariant, string> = {
  primary: 'bg-accent text-on-accent shadow-sm hover:bg-accent-hover',
  secondary: 'border border-line bg-surface text-ink hover:bg-surface-2',
  ghost: 'text-muted hover:bg-surface-2 hover:text-ink',
  soft: 'border border-accent/35 bg-accent-soft/60 text-accent hover:border-accent/55 hover:bg-accent-soft',
};

const sizeStyles: Record<ButtonSize, string> = {
  sm: 'h-9 gap-1.5 rounded-lg px-3 text-control',
  md: 'h-10 gap-2 rounded-xl px-4 text-sm',
  icon: 'size-9 justify-center rounded-lg',
};

export function buttonClass({
  variant = 'secondary',
  size = 'md',
  className,
}: {
  variant?: ButtonVariant;
  size?: ButtonSize;
  className?: string;
} = {}): string {
  return cn(baseClass, variantStyles[variant], sizeStyles[size], className);
}

import React from 'react';
import clsx from 'clsx';
import { Loader2 } from 'lucide-react';

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'ghost';
  size?: 'md' | 'lg';
  loading?: boolean;
  icon?: React.ReactNode;
}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ variant = 'primary', size = 'md', loading = false, icon, className, children, disabled, ...rest }, ref) => {
    return (
      <button
        ref={ref}
        disabled={disabled || loading}
        className={clsx(
          'inline-flex items-center justify-center gap-2 rounded-sm font-medium transition-colors duration-150',
          'min-h-[40px] px-4 text-sm disabled:opacity-50 disabled:cursor-not-allowed',
          size === 'lg' && 'min-h-[44px] px-5 text-base',
          variant === 'primary' && 'bg-accent text-accent-contrast hover:opacity-90',
          variant === 'secondary' && 'bg-surface border border-border text-text hover:bg-surface-2',
          variant === 'ghost' && 'bg-transparent text-text-muted hover:text-text hover:bg-surface-2',
          className,
        )}
        {...rest}
      >
        {loading ? <Loader2 className="w-4 h-4 animate-spin" strokeWidth={1.5} aria-hidden="true" /> : icon}
        {children}
      </button>
    );
  },
);
Button.displayName = 'Button';

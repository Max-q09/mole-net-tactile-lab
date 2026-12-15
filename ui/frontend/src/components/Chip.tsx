import React from 'react';
import clsx from 'clsx';

export interface ChipProps {
  tone?: 'accent' | 'warn' | 'danger' | 'muted';
  children: React.ReactNode;
  className?: string;
}

export function Chip({ tone = 'muted', children, className }: ChipProps) {
  return (
    <span
      className={clsx(
        'inline-flex items-center gap-1.5 rounded-sm border px-2.5 py-0.5 text-xs font-medium',
        tone === 'accent' && 'border-accent text-accent bg-surface-2',
        tone === 'warn' && 'border-warn text-warn bg-surface-2',
        tone === 'danger' && 'border-danger text-danger bg-surface-2',
        tone === 'muted' && 'border-border text-text-muted bg-surface-2',
        className,
      )}
    >
      {children}
    </span>
  );
}

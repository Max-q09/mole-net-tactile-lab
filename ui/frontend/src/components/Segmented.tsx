import React from 'react';
import clsx from 'clsx';

export interface SegmentedOption<T extends string> {
  value: T;
  label: string;
  disabled?: boolean;
  title?: string;
}

export interface SegmentedProps<T extends string> {
  label: string;
  value: T;
  options: SegmentedOption<T>[];
  onChange: (v: T) => void;
  className?: string;
}

export function Segmented<T extends string>({
  label,
  value,
  options,
  onChange,
  className,
}: SegmentedProps<T>) {
  const onKeyDown = (e: React.KeyboardEvent, idx: number) => {
    const enabled = options.map((o, i) => ({ o, i })).filter((x) => !x.o.disabled);
    if (enabled.length === 0) return;
    const curPos = enabled.findIndex((x) => x.i === idx);
    if (e.key === 'ArrowRight' || e.key === 'ArrowDown') {
      e.preventDefault();
      const next = enabled[(curPos + 1) % enabled.length];
      onChange(next.o.value);
    } else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
      e.preventDefault();
      const prev = enabled[(curPos - 1 + enabled.length) % enabled.length];
      onChange(prev.o.value);
    }
  };

  return (
    <div
      role="radiogroup"
      aria-label={label}
      className={clsx(
        'inline-flex flex-wrap rounded-sm border border-border bg-surface-2 p-1 gap-1',
        className,
      )}
    >
      {options.map((opt, idx) => {
        const checked = opt.value === value;
        return (
          <button
            key={opt.value}
            type="button"
            role="radio"
            aria-checked={checked}
            disabled={opt.disabled}
            title={opt.title}
            tabIndex={checked ? 0 : -1}
            onClick={() => !opt.disabled && onChange(opt.value)}
            onKeyDown={(e) => onKeyDown(e, idx)}
            className={clsx(
              'px-3 min-h-[40px] rounded-sm text-xs font-medium transition-colors',
              checked
                ? 'bg-accent text-accent-contrast'
                : 'text-text-muted hover:text-text',
              opt.disabled && 'opacity-40 cursor-not-allowed',
            )}
          >
            {opt.label}
          </button>
        );
      })}
    </div>
  );
}

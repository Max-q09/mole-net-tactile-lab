import React from 'react';
import clsx from 'clsx';
import { ObjectIcon } from './icons/objects/ObjectIcon';

export interface ObjectPickerProps {
  classes: string[];
  value: string;
  onChange: (c: string) => void;
}

export function ObjectPicker({ classes, value, onChange }: ObjectPickerProps) {
  return (
    <div className="flex flex-col gap-2">
      <span className="text-sm font-medium text-text">Object</span>
      <div
        role="radiogroup"
        aria-label="Object class"
        className="grid grid-cols-4 lg:grid-cols-2 gap-2"
      >
        {classes.map((c) => {
          const checked = c === value;
          return (
            <button
              key={c}
              type="button"
              role="radio"
              aria-checked={checked}
              onClick={() => onChange(c)}
              className={clsx(
                'flex flex-col items-center justify-center gap-1 rounded-sm border p-2 min-h-[68px] text-xs font-medium capitalize transition-colors',
                checked
                  ? 'border-accent bg-surface-2 text-accent'
                  : 'border-border bg-surface text-text-muted hover:text-text',
              )}
            >
              <ObjectIcon name={c} />
              <span>{c}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

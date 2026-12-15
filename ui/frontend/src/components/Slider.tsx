import React, { useId } from 'react';

export interface SliderProps {
  label: string;
  min: number;
  max: number;
  step: number;
  value: number;
  onChange: (v: number) => void;
  format?: (v: number) => string;
  ticks?: { value: number; label: string }[];
  disabled?: boolean;
}

export function Slider({
  label,
  min,
  max,
  step,
  value,
  onChange,
  format = (v) => String(v),
  ticks,
  disabled = false,
}: SliderProps) {
  const id = useId();
  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex items-center justify-between gap-2">
        <label htmlFor={id} className="text-sm font-medium text-text">
          {label}
        </label>
        <span className="font-mono text-xs text-text-muted">{format(value)}</span>
      </div>
      <input
        id={id}
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        disabled={disabled}
        onChange={(e) => onChange(Number(e.target.value))}
        className="w-full h-10 accent-accent cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
      />
      {ticks && ticks.length > 0 && (
        <div className="flex justify-between text-[11px] font-mono text-text-muted">
          {ticks.map((t) => (
            <span key={t.value}>{t.label}</span>
          ))}
        </div>
      )}
    </div>
  );
}

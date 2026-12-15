import React, { useEffect, useState } from 'react';
import clsx from 'clsx';
import { useReducedMotion } from '../hooks/useReducedMotion';

export function Card({
  children,
  className,
  ...rest
}: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={clsx(
        'min-w-0 bg-surface border border-border rounded-md p-4 md:p-6 shadow-1',
        className,
      )}
      {...rest}
    >
      {children}
    </div>
  );
}

export interface StatProps {
  label: string;
  value: number | null;
  format: (v: number | null) => string;
  sub?: React.ReactNode;
  badge?: React.ReactNode;
}

export function Stat({ label, value, format, sub, badge }: StatProps) {
  const reduced = useReducedMotion();
  const [display, setDisplay] = useState<number | null>(reduced ? value : value === null ? null : 0);

  useEffect(() => {
    if (value === null || reduced) {
      setDisplay(value);
      return;
    }
    let frame = 0;
    const dur = 600;
    const t0 = performance.now();
    const tick = (now: number) => {
      const t = Math.min(1, (now - t0) / dur);
      const eased = 1 - Math.pow(1 - t, 3);
      setDisplay(value * eased);
      if (t < 1) frame = requestAnimationFrame(tick);
      else setDisplay(value);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [value, reduced]);

  return (
    <Card className="flex flex-col gap-2">
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-medium text-text-muted uppercase tracking-wider">{label}</span>
        {badge}
      </div>
      <div className="font-mono text-[32px] leading-[40px] font-semibold text-text">
        {format(display)}
      </div>
      {sub && <div className="text-sm text-text-muted font-mono">{sub}</div>}
    </Card>
  );
}

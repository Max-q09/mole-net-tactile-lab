import React, { useRef, useState } from 'react';

export interface OffsetPadProps {
  x: number;
  y: number;
  maxCm: number;
  onChange: (x: number, y: number) => void;
}

export function OffsetPad({ x, y, maxCm, onChange }: OffsetPadProps) {
  const padRef = useRef<HTMLDivElement>(null);
  const [dragging, setDragging] = useState(false);

  const clampPoint = (nx: number, ny: number): [number, number] => {
    const d = Math.hypot(nx, ny);
    if (d > maxCm && d > 0) {
      const s = maxCm / d;
      return [Number((nx * s).toFixed(2)), Number((ny * s).toFixed(2))];
    }
    return [Number(nx.toFixed(2)), Number(ny.toFixed(2))];
  };

  const updateFromPointer = (clientX: number, clientY: number) => {
    if (!padRef.current) return;
    const rect = padRef.current.getBoundingClientRect();
    const px = (clientX - rect.left) / rect.width;
    const py = (clientY - rect.top) / rect.height;
    const nx = (px * 2 - 1) * maxCm;
    const ny = (1 - py * 2) * maxCm;
    const [cx, cy] = clampPoint(nx, ny);
    onChange(cx, cy);
  };

  const onKeyDown = (e: React.KeyboardEvent) => {
    const step = e.shiftKey ? 0.25 : 0.05;
    let nx = x;
    let ny = y;
    if (e.key === 'ArrowRight') nx += step;
    else if (e.key === 'ArrowLeft') nx -= step;
    else if (e.key === 'ArrowUp') ny += step;
    else if (e.key === 'ArrowDown') ny -= step;
    else return;
    e.preventDefault();
    const [cx, cy] = clampPoint(nx, ny);
    onChange(cx, cy);
  };

  const leftPct = 50 + (x / maxCm) * 50;
  const topPct = 50 - (y / maxCm) * 50;

  return (
    <div className="flex flex-col gap-2">
      <span className="text-sm font-medium text-text">Object offset</span>
      <div
        ref={padRef}
        role="application"
        tabIndex={0}
        aria-label="Object offset"
        onKeyDown={onKeyDown}
        onPointerDown={(e) => {
          setDragging(true);
          e.currentTarget.setPointerCapture(e.pointerId);
          updateFromPointer(e.clientX, e.clientY);
        }}
        onPointerMove={(e) => {
          if (dragging) updateFromPointer(e.clientX, e.clientY);
        }}
        onPointerUp={() => setDragging(false)}
        className="relative w-[160px] h-[160px] rounded-full border border-border bg-surface-2 cursor-crosshair select-none touch-none"
      >
        <div className="absolute inset-y-0 left-1/2 w-px bg-border pointer-events-none" />
        <div className="absolute inset-x-0 top-1/2 h-px bg-border pointer-events-none" />
        <div
          className="absolute w-4 h-4 -ml-2 -mt-2 rounded-full bg-accent border border-accent-contrast pointer-events-none"
          style={{ left: `${leftPct}%`, top: `${topPct}%` }}
        />
      </div>
      <div className="font-mono text-xs text-text-muted">
        {`x ${x.toFixed(2)} cm · y ${y.toFixed(2)} cm`}
      </div>
    </div>
  );
}

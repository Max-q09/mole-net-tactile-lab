import React from 'react';
import { rayAngleDeg } from '../lib/geometry';

export function Logo({ className = '' }: { className?: string }) {
  const rays = Array.from({ length: 22 }, (_, k) => {
    const theta = (rayAngleDeg(k) * Math.PI) / 180;
    const x1 = 12 + 4 * Math.cos(theta);
    const y1 = 12 - 4 * Math.sin(theta);
    const x2 = 12 + 11 * Math.cos(theta);
    const y2 = 12 - 11 * Math.sin(theta);
    const central = k === 10 || k === 11;
    return (
      <line
        key={k}
        x1={x1.toFixed(2)}
        y1={y1.toFixed(2)}
        x2={x2.toFixed(2)}
        y2={y2.toFixed(2)}
        stroke="currentColor"
        strokeWidth={central ? 1.8 : 1}
        strokeLinecap="round"
        opacity={central ? 1 : 0.7}
      />
    );
  });

  return (
    <span className={`inline-flex items-center gap-2 ${className}`}>
      <svg
        width="24"
        height="24"
        viewBox="0 0 24 24"
        aria-hidden="true"
        className="text-accent shrink-0"
      >
        {rays}
      </svg>
      <span className="font-semibold text-lg tracking-tight text-text">Mole-Net</span>
    </span>
  );
}

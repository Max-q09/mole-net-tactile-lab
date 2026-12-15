import React, { useEffect, useMemo, useState } from 'react';
import { interpolateRgb } from 'd3-interpolate';
import { motion } from 'framer-motion';
import { cssVar } from '../lib/cssvar';
import { describeArcWedge, rayAngleDeg } from '../lib/geometry';
import { useReducedMotion } from '../hooks/useReducedMotion';
import type { Taxel } from '../lib/types';

export interface NoseCanvasProps {
  taxels: Taxel[];
  values?: number[][];
  activeIds?: Set<number>;
  colorBy: 'value' | 'importance' | 'none';
  arc?: { start: number; n_keep: number } | null;
  pulseKey?: number;
  showValues?: boolean;
  onHover?: (t: Taxel | null) => void;
  ariaLabel: string;
  className?: string;
}

export function NoseCanvas({
  taxels,
  values,
  activeIds,
  colorBy,
  arc,
  pulseKey = 0,
  showValues = true,
  onHover,
  ariaLabel,
  className = '',
}: NoseCanvasProps) {
  const reduced = useReducedMotion();
  const [hovered, setHovered] = useState<Taxel | null>(null);
  const [themeTick, setThemeTick] = useState(0);

  // Re-read CSS variables when data-theme changes
  useEffect(() => {
    const obs = new MutationObserver(() => setThemeTick((t) => t + 1));
    obs.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
    return () => obs.disconnect();
  }, []);

  const colorInterpolator = useMemo(() => {
    void themeTick;
    const c0 = cssVar('--heat-0') || 'var(--surface-2)';
    const c1 = cssVar('--heat-1') || 'var(--accent)';
    try {
      return interpolateRgb(c0, c1);
    } catch {
      return () => c1;
    }
  }, [themeTick]);

  const rays = useMemo(() => {
    const byRow = new Map<number, number>();
    for (const t of taxels) {
      const prev = byRow.get(t.row) ?? 0;
      if (t.r_cm > prev) byRow.set(t.row, t.r_cm);
    }
    return Array.from({ length: 22 }, (_, row) => {
      const maxR = byRow.get(row) ?? 1.2;
      const rEnd = maxR + 0.1;
      const rad = (rayAngleDeg(row) * Math.PI) / 180;
      return {
        row,
        x2: rEnd * Math.cos(rad),
        y2: -rEnd * Math.sin(rad),
      };
    });
  }, [taxels]);

  const maxF = useMemo(() => {
    let m = 0;
    for (const t of taxels) {
      if (typeof t.importance_f === 'number' && t.importance_f > m) {
        m = t.importance_f;
      }
    }
    return m;
  }, [taxels]);

  const inArc = (row: number) => {
    if (!arc) return true;
    return row >= arc.start && row < arc.start + arc.n_keep;
  };

  const getValue = (t: Taxel) => values?.[t.row]?.[t.col] ?? 0;

  const handleHover = (t: Taxel | null) => {
    setHovered(t);
    onHover?.(t);
  };

  return (
    <div className={`relative w-full ${className}`}>
      <svg
        viewBox="-1.6 -1.6 3.2 3.2"
        role="img"
        aria-label={ariaLabel}
        className="w-full h-auto block select-none"
      >
        {arc && arc.n_keep < 22 && (
          <path
            d={describeArcWedge(arc.start, arc.n_keep, 1.4)}
            fill="var(--accent)"
            fillOpacity={0.08}
          />
        )}

        {rays.map((ray) => (
          <line
            key={ray.row}
            x1={0}
            y1={0}
            x2={ray.x2}
            y2={ray.y2}
            stroke="var(--border)"
            strokeWidth={0.012}
            opacity={inArc(ray.row) ? 1 : 0.35}
          />
        ))}

        {!reduced && pulseKey > 0 && (
          <motion.circle
            key={pulseKey}
            cx={0}
            cy={0}
            fill="none"
            stroke="var(--accent)"
            strokeWidth={0.02}
            initial={{ r: 0.05, opacity: 0.8 }}
            animate={{ r: 1.4, opacity: 0 }}
            transition={{ duration: 0.3, ease: [0.2, 0, 0, 1] }}
          />
        )}

        {taxels.map((t) => {
          const isActive = !activeIds || activeIds.has(t.id);
          const v = getValue(t);
          const f = t.importance_f ?? 0;
          let fill = 'var(--surface-2)';
          let stroke = 'var(--border)';
          let strokeWidth = 0.012;
          let strokeDasharray: string | undefined;

          if (!isActive) {
            fill = 'none';
            stroke = 'var(--border)';
            strokeWidth = 0.015;
            strokeDasharray = '0.03 0.03';
          } else if (colorBy === 'value') {
            if (v > 0) {
              fill = colorInterpolator(v);
              stroke = 'var(--border)';
            } else {
              fill = 'var(--surface-2)';
              stroke = 'var(--border)';
            }
          } else if (colorBy === 'importance') {
            const ratio = maxF > 0 ? f / maxF : 0;
            fill = ratio > 0 ? colorInterpolator(ratio) : 'var(--surface-2)';
            stroke = 'var(--border)';
          } else {
            fill = 'var(--surface-2)';
            stroke = 'var(--accent)';
            strokeWidth = 0.015;
          }

          return (
            <circle
              key={t.id}
              cx={t.x_cm}
              cy={-t.y_cm}
              r={0.045}
              fill={fill}
              stroke={stroke}
              strokeWidth={strokeWidth}
              strokeDasharray={strokeDasharray}
              opacity={inArc(t.row) ? 1 : 0.35}
              data-taxel-id={t.id}
              data-active={isActive ? 'true' : 'false'}
              onMouseEnter={() => handleHover(t)}
              onMouseLeave={() => handleHover(null)}
            />
          );
        })}

        <circle cx={0} cy={0} r={0.03} fill="var(--text-muted)" />
      </svg>

      {showValues && hovered && (
        <div
          role="tooltip"
          className="mt-2 rounded-sm border border-border bg-surface-2 px-2.5 py-1 text-xs font-mono text-text"
        >
          {`id ${hovered.id} · ray ${hovered.row} · ${hovered.r_cm.toFixed(2)} cm · value ${getValue(hovered).toFixed(2)}`}
        </div>
      )}

      <div className="sr-only top-0 left-0">
        <table>
          <caption>{ariaLabel}</caption>
          <thead>
            <tr>
              <th>ID</th>
              <th>Row</th>
              <th>Col</th>
              <th>Value</th>
            </tr>
          </thead>
          <tbody>
            {taxels.map((t) => (
              <tr key={t.id}>
                <td>{t.id}</td>
                <td>{t.row}</td>
                <td>{t.col}</td>
                <td>{getValue(t).toFixed(2)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

import React, { useMemo } from 'react';
import { interpolateRgb } from 'd3-interpolate';
import { cssVar } from '../lib/cssvar';

export interface HeatmapProps {
  classes: string[];
  matrix: number[][];
  mode: 'row_pct' | 'counts';
  ariaLabel: string;
}

export function Heatmap({ classes, matrix, mode, ariaLabel }: HeatmapProps) {
  const rowSums = useMemo(
    () => matrix.map((row) => row.reduce((a, b) => a + b, 0)),
    [matrix],
  );

  const maxCount = useMemo(() => {
    let m = 1;
    for (const row of matrix) {
      for (const v of row) if (v > m) m = v;
    }
    return m;
  }, [matrix]);

  const interp = useMemo(() => {
    const c0 = cssVar('--heat-0') || 'var(--surface-2)';
    const c1 = cssVar('--heat-1') || 'var(--accent)';
    try {
      return interpolateRgb(c0, c1);
    } catch {
      return () => c1;
    }
  }, []);

  const n = classes.length;
  const cellSize = 44;
  const padLeft = 76;
  const padTop = 24;
  const padBottom = 64;
  const W = padLeft + n * cellSize + 16;
  const H = padTop + n * cellSize + padBottom;

  return (
    <div className="w-full overflow-x-auto">
      <svg
        viewBox={`0 0 ${W} ${H}`}
        role="img"
        aria-label={ariaLabel}
        className="w-full max-w-[520px] h-auto block"
      >
        {matrix.map((row, ri) =>
          row.map((cnt, ci) => {
            const pct = rowSums[ri] > 0 ? (cnt / rowSums[ri]) * 100 : 0;
            const norm = mode === 'row_pct' ? pct / 100 : cnt / maxCount;
            const fill = norm > 0 ? interp(norm) : 'var(--surface-2)';
            const isDiag = ri === ci;
            const textColor = norm > 0.55 ? 'var(--accent-contrast)' : 'var(--text)';
            return (
              <g key={`${ri}-${ci}`}>
                <rect
                  x={padLeft + ci * cellSize}
                  y={padTop + ri * cellSize}
                  width={cellSize - 2}
                  height={cellSize - 2}
                  rx={3}
                  fill={fill}
                  stroke={isDiag ? 'var(--accent)' : 'var(--border)'}
                  strokeWidth={isDiag ? 1.5 : 0.75}
                />
                <text
                  x={padLeft + ci * cellSize + (cellSize - 2) / 2}
                  y={padTop + ri * cellSize + (cellSize - 2) / 2 + 4}
                  textAnchor="middle"
                  fill={textColor}
                  className="font-mono text-[12px]"
                >
                  {mode === 'row_pct' ? `${pct.toFixed(0)}%` : String(cnt)}
                </text>
              </g>
            );
          }),
        )}

        {classes.map((cls, i) => (
          <text
            key={`y-${cls}`}
            x={padLeft - 8}
            y={padTop + i * cellSize + cellSize / 2 + 4}
            textAnchor="end"
            fill="var(--text-muted)"
            className="text-[11px] capitalize"
          >
            {cls}
          </text>
        ))}

        {classes.map((cls, i) => {
          const cx = padLeft + i * cellSize + cellSize / 2;
          const cy = padTop + n * cellSize + 14;
          return (
            <text
              key={`x-${cls}`}
              x={cx}
              y={cy}
              textAnchor="end"
              transform={`rotate(-45 ${cx} ${cy})`}
              fill="var(--text-muted)"
              className="text-[11px] capitalize"
            >
              {cls}
            </text>
          );
        })}
      </svg>

      <div className="sr-only top-0 left-0">
        <table>
          <caption>{ariaLabel}</caption>
          <thead>
            <tr>
              <th>Actual \ Predicted</th>
              {classes.map((c) => (
                <th key={c}>{c}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {matrix.map((row, ri) => (
              <tr key={classes[ri]}>
                <th>{classes[ri]}</th>
                {row.map((cnt, ci) => (
                  <td key={ci}>
                    {mode === 'row_pct'
                      ? `${(rowSums[ri] > 0 ? (cnt / rowSums[ri]) * 100 : 0).toFixed(1)}%`
                      : String(cnt)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

import React, { useMemo } from 'react';
import { scaleBand, scaleLinear } from 'd3-scale';
import { formatMs } from '../lib/format';

export interface LatencyItem {
  config: string;
  p95_ms: number;
}

export function LatencyBars({
  items,
  budgetMs,
  ariaLabel,
}: {
  items: LatencyItem[];
  budgetMs: number;
  ariaLabel: string;
}) {
  const W = 520;
  const H = Math.max(160, items.length * 48 + 48);
  const pad = { top: 20, right: 64, bottom: 32, left: 120 };
  const innerW = W - pad.left - pad.right;
  const innerH = H - pad.top - pad.bottom;

  const maxVal = useMemo(
    () => Math.max(budgetMs * 1.1, ...items.map((i) => i.p95_ms * 1.2)),
    [items, budgetMs],
  );

  const xScale = useMemo(
    () => scaleLinear().domain([0, maxVal]).range([pad.left, pad.left + innerW]),
    [maxVal, pad.left, innerW],
  );

  const yScale = useMemo(
    () =>
      scaleBand<string>()
        .domain(items.map((i) => i.config))
        .range([pad.top, pad.top + innerH])
        .padding(0.35),
    [items, pad.top, innerH],
  );

  return (
    <div className="w-full">
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={ariaLabel} className="w-full h-auto block">
        <line
          x1={xScale(budgetMs)}
          x2={xScale(budgetMs)}
          y1={pad.top}
          y2={pad.top + innerH}
          stroke="var(--series-4)"
          strokeDasharray="5 4"
          strokeWidth={1.5}
        />
        <text
          x={xScale(budgetMs)}
          y={pad.top - 6}
          textAnchor="middle"
          fill="var(--series-4)"
          className="text-[11px] font-mono"
        >
          {`${budgetMs} ms budget`}
        </text>

        {items.map((item) => {
          const y = yScale(item.config) ?? 0;
          const bh = yScale.bandwidth();
          const bw = Math.max(2, xScale(item.p95_ms) - pad.left);
          const color = item.config.startsWith('uniform')
            ? 'var(--series-2)'
            : item.config.startsWith('mole_pruned')
              ? 'var(--series-3)'
              : 'var(--series-1)';
          return (
            <g key={item.config}>
              <text
                x={pad.left - 8}
                y={y + bh / 2 + 4}
                textAnchor="end"
                fill="var(--text)"
                className="font-mono text-[12px]"
              >
                {item.config}
              </text>
              <rect x={pad.left} y={y} width={bw} height={bh} rx={3} fill={color} />
              <text
                x={pad.left + bw + 6}
                y={y + bh / 2 + 4}
                fill="var(--text)"
                className="font-mono text-[12px]"
              >
                {formatMs(item.p95_ms)}
              </text>
            </g>
          );
        })}
      </svg>

      <div className="sr-only top-0 left-0">
        <table>
          <caption>{ariaLabel}</caption>
          <thead>
            <tr>
              <th>Config</th>
              <th>p95 latency</th>
            </tr>
          </thead>
          <tbody>
            {items.map((item) => (
              <tr key={item.config}>
                <td>{item.config}</td>
                <td>{formatMs(item.p95_ms)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

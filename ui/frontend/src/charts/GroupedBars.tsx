import React, { useMemo } from 'react';
import { scaleBand, scaleLinear } from 'd3-scale';
import { formatAccuracy } from '../lib/format';

export interface GroupedBarItem {
  config: string;
  contact_pct: number;
  accuracy: number;
}

function seriesTone(config: string): 'series-1' | 'series-2' | 'series-3' {
  if (config.startsWith('uniform')) return 'series-2';
  if (config.startsWith('mole_pruned')) return 'series-3';
  return 'series-1';
}

export function GroupedBars({
  rows,
  ariaLabel,
}: {
  rows: GroupedBarItem[];
  ariaLabel: string;
}) {
  const filtered = useMemo(() => rows.filter((r) => r.contact_pct > 0), [rows]);
  const contacts = [100, 50, 20];
  const configs = useMemo(
    () => Array.from(new Set(filtered.map((r) => r.config))),
    [filtered],
  );

  const W = 560;
  const H = 300;
  const pad = { top: 24, right: 20, bottom: 40, left: 52 };
  const innerW = W - pad.left - pad.right;
  const innerH = H - pad.top - pad.bottom;

  const x0 = useMemo(
    () => scaleBand<number>().domain(contacts).range([pad.left, pad.left + innerW]).padding(0.25),
    [pad.left, innerW],
  );

  const x1 = useMemo(
    () => scaleBand<string>().domain(configs).range([0, x0.bandwidth()]).padding(0.12),
    [configs, x0],
  );

  const yScale = useMemo(
    () => scaleLinear().domain([0, 1]).range([pad.top + innerH, pad.top]),
    [pad.top, innerH],
  );

  const yTicks = [0, 0.2, 0.4, 0.6, 0.8, 1.0];

  return (
    <div className="w-full flex flex-col gap-3">
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={ariaLabel} className="w-full h-auto block">
        {yTicks.map((t) => (
          <g key={t}>
            <line
              x1={pad.left}
              x2={pad.left + innerW}
              y1={yScale(t)}
              y2={yScale(t)}
              stroke="var(--border)"
              strokeWidth={1}
            />
            <text
              x={pad.left - 8}
              y={yScale(t) + 4}
              textAnchor="end"
              fill="var(--text-muted)"
              className="font-mono text-[11px]"
            >
              {`${Math.round(t * 100)}%`}
            </text>
          </g>
        ))}

        {contacts.map((c) => {
          const gx = x0(c) ?? 0;
          return (
            <g key={c} transform={`translate(${gx}, 0)`}>
              {configs.map((cfg) => {
                const row = filtered.find((r) => r.contact_pct === c && r.config === cfg);
                const val = row ? row.accuracy : 0;
                const bx = x1(cfg) ?? 0;
                const bw = x1.bandwidth();
                const by = yScale(val);
                const bh = pad.top + innerH - by;
                const tone = seriesTone(cfg);
                return (
                  <g key={cfg}>
                    <rect
                      x={bx}
                      y={by}
                      width={bw}
                      height={Math.max(0, bh)}
                      fill={`var(--${tone})`}
                      rx={2}
                    />
                    <text
                      x={bx + bw / 2}
                      y={by - 5}
                      textAnchor="middle"
                      fill="var(--text)"
                      className="font-mono text-[10px]"
                    >
                      {formatAccuracy(val)}
                    </text>
                  </g>
                );
              })}
              <text
                x={x0.bandwidth() / 2}
                y={pad.top + innerH + 20}
                textAnchor="middle"
                fill="var(--text-muted)"
                className="font-mono text-[12px]"
              >
                {`${c}%`}
              </text>
            </g>
          );
        })}
      </svg>

      <div className="flex flex-wrap gap-4 text-xs text-text-muted">
        {configs.map((cfg) => (
          <div key={cfg} className="inline-flex items-center gap-1.5">
            <span
              className="w-3 h-3 rounded-sm inline-block"
              style={{ backgroundColor: `var(--${seriesTone(cfg)})` }}
            />
            <span className="font-mono">{cfg}</span>
          </div>
        ))}
      </div>

      <div className="sr-only top-0 left-0">
        <table>
          <caption>{ariaLabel}</caption>
          <thead>
            <tr>
              <th>Config</th>
              <th>Contact</th>
              <th>Accuracy</th>
            </tr>
          </thead>
          <tbody>
            {filtered.map((r, i) => (
              <tr key={i}>
                <td>{r.config}</td>
                <td>{`${r.contact_pct}%`}</td>
                <td>{formatAccuracy(r.accuracy)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

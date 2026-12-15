import React, { useMemo, useState } from 'react';
import { scaleLinear } from 'd3-scale';
import { line as d3Line } from 'd3-shape';

export interface LineSeries {
  id: string;
  label: string;
  points: { x: number; y: number }[];
  tone: 'series-1' | 'series-2' | 'series-3' | 'series-4';
  marker: 'circle' | 'square' | 'triangle' | 'none';
  dashed?: boolean;
}

export interface HLine {
  y: number;
  label: string;
  tone: 'warn' | 'series-4' | 'accent';
}

export interface LineChartProps {
  series: LineSeries[];
  xDomain: [number, number];
  yDomain?: [number, number];
  xLabel: string;
  yLabel: string;
  xReversed?: boolean;
  hLines?: HLine[];
  highlight?: { x: number; y: number; label: string; warn?: boolean };
  markersExtra?: { x: number; y: number; label: string; tone?: 'warn' | 'accent' }[];
  formatX?: (x: number) => string;
  formatY?: (y: number) => string;
  ariaLabel: string;
}

function MarkerShape({
  type,
  cx,
  cy,
  fill,
  size = 4,
}: {
  type: LineSeries['marker'];
  cx: number;
  cy: number;
  fill: string;
  size?: number;
}) {
  if (type === 'none') return null;
  if (type === 'circle') return <circle cx={cx} cy={cy} r={size} fill={fill} />;
  if (type === 'square') {
    return <rect x={cx - size} y={cy - size} width={size * 2} height={size * 2} fill={fill} />;
  }
  const h = size * 1.15;
  return (
    <polygon
      points={`${cx},${cy - h} ${cx - h},${cy + h} ${cx + h},${cy + h}`}
      fill={fill}
    />
  );
}

export function LineChart({
  series,
  xDomain,
  yDomain = [0, 1],
  xLabel,
  yLabel,
  xReversed = false,
  hLines = [],
  highlight,
  markersExtra = [],
  formatX = (x) => String(x),
  formatY = (y) => `${Math.round(y * 100)}%`,
  ariaLabel,
}: LineChartProps) {
  const W = 560;
  const H = 300;
  const pad = { top: 20, right: 24, bottom: 44, left: 56 };
  const innerW = W - pad.left - pad.right;
  const innerH = H - pad.top - pad.bottom;

  const xScale = useMemo(
    () =>
      scaleLinear()
        .domain(xDomain)
        .range(xReversed ? [pad.left + innerW, pad.left] : [pad.left, pad.left + innerW]),
    [xDomain, xReversed, pad.left, innerW],
  );

  const yScale = useMemo(
    () => scaleLinear().domain(yDomain).range([pad.top + innerH, pad.top]),
    [yDomain, pad.top, innerH],
  );

  const pathGen = useMemo(
    () =>
      d3Line<{ x: number; y: number }>()
        .x((d) => xScale(d.x))
        .y((d) => yScale(d.y)),
    [xScale, yScale],
  );

  const yTicks = [0, 0.2, 0.4, 0.6, 0.8, 1.0].filter((t) => t >= yDomain[0] && t <= yDomain[1]);

  const xTicks = useMemo(() => {
    const xs = new Set<number>();
    for (const s of series) {
      for (const p of s.points) xs.add(p.x);
    }
    return Array.from(xs).sort((a, b) => a - b);
  }, [series]);

  const allPoints = useMemo(() => {
    const out: { seriesLabel: string; x: number; y: number; tone: string }[] = [];
    for (const s of series) {
      for (const p of s.points) {
        out.push({ seriesLabel: s.label, x: p.x, y: p.y, tone: s.tone });
      }
    }
    return out;
  }, [series]);

  const [focusIdx, setFocusIdx] = useState<number | null>(null);

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (allPoints.length === 0) return;
    if (e.key === 'ArrowRight' || e.key === 'ArrowDown') {
      e.preventDefault();
      setFocusIdx((i) => (i === null ? 0 : (i + 1) % allPoints.length));
    } else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
      e.preventDefault();
      setFocusIdx((i) => (i === null ? 0 : (i - 1 + allPoints.length) % allPoints.length));
    } else if (e.key === 'Escape') {
      setFocusIdx(null);
    }
  };

  const focusedPt = focusIdx !== null ? allPoints[focusIdx] : null;

  return (
    <div className="w-full flex flex-col gap-2">
      <div
        tabIndex={0}
        onKeyDown={handleKeyDown}
        onMouseLeave={() => setFocusIdx(null)}
        className="w-full rounded-sm focus-visible:outline-2"
      >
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
                {formatY(t)}
              </text>
            </g>
          ))}

          {xTicks.map((t) => (
            <text
              key={t}
              x={xScale(t)}
              y={pad.top + innerH + 18}
              textAnchor="middle"
              fill="var(--text-muted)"
              className="font-mono text-[11px]"
            >
              {formatX(t)}
            </text>
          ))}

          <text
            x={pad.left + innerW / 2}
            y={H - 6}
            textAnchor="middle"
            fill="var(--text-muted)"
            className="text-[12px]"
          >
            {xLabel}
          </text>
          <text
            x={14}
            y={pad.top + innerH / 2}
            textAnchor="middle"
            transform={`rotate(-90 14 ${pad.top + innerH / 2})`}
            fill="var(--text-muted)"
            className="text-[12px]"
          >
            {yLabel}
          </text>

          {hLines.map((hl) => (
            <g key={hl.label}>
              <line
                x1={pad.left}
                x2={pad.left + innerW}
                y1={yScale(hl.y)}
                y2={yScale(hl.y)}
                stroke={`var(--${hl.tone})`}
                strokeDasharray="5 4"
                strokeWidth={1.5}
              />
              <text
                x={pad.left + innerW - 4}
                y={yScale(hl.y) - 6}
                textAnchor="end"
                fill={`var(--${hl.tone})`}
                className="text-[11px] font-medium"
              >
                {hl.label}
              </text>
            </g>
          ))}

          {series.map((s) => {
            const d = pathGen(s.points) ?? '';
            const color = `var(--${s.tone})`;
            return (
              <g key={s.id}>
                <path
                  d={d}
                  fill="none"
                  stroke={color}
                  strokeWidth={2}
                  strokeDasharray={s.dashed ? '6 4' : undefined}
                />
                {s.points.map((p, pi) => (
                  <g
                    key={`${s.id}-${pi}`}
                    onMouseEnter={() => {
                      const idx = allPoints.findIndex(
                        (ap) => ap.seriesLabel === s.label && ap.x === p.x && ap.y === p.y,
                      );
                      if (idx >= 0) setFocusIdx(idx);
                    }}
                    className="cursor-pointer"
                  >
                    <MarkerShape type={s.marker} cx={xScale(p.x)} cy={yScale(p.y)} fill={color} />
                  </g>
                ))}
              </g>
            );
          })}

          {markersExtra.map((m, i) => (
            <g key={i}>
              <circle
                cx={xScale(m.x)}
                cy={yScale(m.y)}
                r={7}
                fill="none"
                stroke={`var(--${m.tone ?? 'warn'})`}
                strokeWidth={2}
              />
              <text
                x={xScale(m.x)}
                y={yScale(m.y) - 11}
                textAnchor="middle"
                fill={`var(--${m.tone ?? 'warn'})`}
                className="text-[11px] font-semibold"
              >
                {m.label}
              </text>
            </g>
          ))}

          {highlight && (
            <g>
              <circle
                cx={xScale(highlight.x)}
                cy={yScale(highlight.y)}
                r={7}
                fill="none"
                stroke={highlight.warn ? 'var(--warn)' : 'var(--accent)'}
                strokeWidth={2.5}
              />
              <text
                x={xScale(highlight.x)}
                y={yScale(highlight.y) + 18}
                textAnchor="middle"
                fill={highlight.warn ? 'var(--warn)' : 'var(--accent)'}
                className="text-[11px] font-semibold"
              >
                {highlight.label}
              </text>
            </g>
          )}
        </svg>
      </div>

      {focusedPt && (
        <div role="tooltip" className="text-xs font-mono text-text bg-surface-2 border border-border rounded-sm px-2.5 py-1 self-start">
          {`${focusedPt.seriesLabel} · ${formatX(focusedPt.x)} · ${formatY(focusedPt.y)}`}
        </div>
      )}

      <div className="flex flex-wrap gap-4 text-xs text-text-muted">
        {series.map((s) => (
          <div key={s.id} className="inline-flex items-center gap-1.5">
            <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true">
              <line
                x1="0"
                x2="14"
                y1="7"
                y2="7"
                stroke={`var(--${s.tone})`}
                strokeWidth="2"
                strokeDasharray={s.dashed ? '3 2' : undefined}
              />
              <MarkerShape type={s.marker} cx={7} cy={7} fill={`var(--${s.tone})`} size={3} />
            </svg>
            <span>{s.label}</span>
          </div>
        ))}
      </div>

      <div className="sr-only top-0 left-0">
        <table>
          <caption>{ariaLabel}</caption>
          <thead>
            <tr>
              <th>Series</th>
              <th>{xLabel}</th>
              <th>{yLabel}</th>
            </tr>
          </thead>
          <tbody>
            {allPoints.map((pt, i) => (
              <tr key={i}>
                <td>{pt.seriesLabel}</td>
                <td>{formatX(pt.x)}</td>
                <td>{formatY(pt.y)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

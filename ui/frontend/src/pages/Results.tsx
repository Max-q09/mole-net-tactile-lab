import React, { useMemo, useState } from 'react';
import { Download } from 'lucide-react';
import { useConfusion, useFinal, useHealth, useSpeed } from '../hooks/useApi';
import { ApiError } from '../lib/api';
import { formatAccuracy, formatMs } from '../lib/format';
import type { SpeedConfigEntry, SpeedMeta } from '../lib/types';
import { GroupedBars } from '../charts/GroupedBars';
import { Heatmap } from '../charts/Heatmap';
import { LatencyBars } from '../charts/LatencyBars';
import { LineChart, type LineSeries } from '../charts/LineChart';
import { Button } from '../components/Button';
import { Card } from '../components/Card';
import { Chip } from '../components/Chip';
import { Segmented } from '../components/Segmented';
import { Skeleton } from '../components/Skeleton';
import { EmptyState, ErrorState } from '../components/States';
import { Switch } from '../components/Switch';
import { Tooltip } from '../components/Tooltip';

function configMeta(cfg: string): {
  tone: 'series-1' | 'series-2' | 'series-3';
  marker: 'circle' | 'square' | 'triangle';
} {
  if (cfg.startsWith('uniform')) return { tone: 'series-2', marker: 'square' };
  if (cfg.startsWith('mole_pruned')) return { tone: 'series-3', marker: 'triangle' };
  return { tone: 'series-1', marker: 'circle' };
}

function topConfusedPairs(classes: string[], matrix: number[][], k = 3) {
  const pairs: { actual: string; predicted: string; count: number }[] = [];
  for (let r = 0; r < matrix.length; r++) {
    for (let c = 0; c < matrix[r].length; c++) {
      if (r !== c && matrix[r][c] > 0) {
        pairs.push({ actual: classes[r], predicted: classes[c], count: matrix[r][c] });
      }
    }
  }
  pairs.sort((a, b) => b.count - a.count);
  return pairs.slice(0, k);
}

export default function Results() {
  const { data: health } = useHealth();
  const { data: finalData, isLoading: finalLoading, isError: finalError, error: finalErrObj, refetch: refetchFinal } = useFinal();
  const [cmLayout, setCmLayout] = useState<'uniform' | 'mole'>('mole');
  const [cmMode, setCmMode] = useState<'row_pct' | 'counts'>('row_pct');
  const [showTable, setShowTable] = useState(false);

  const { data: cmData } = useConfusion(cmLayout);
  const { data: speedData } = useSpeed();

  const lineSeries = useMemo<LineSeries[]>(() => {
    if (!finalData) return [];
    const configs = Array.from(new Set(finalData.rows.map((r) => r.config)));
    return configs.map((cfg) => {
      const m = configMeta(cfg);
      const pts = finalData.rows
        .filter((r) => r.config === cfg && r.contact_pct > 0)
        .sort((a, b) => a.contact_pct - b.contact_pct)
        .map((r) => ({ x: r.contact_pct, y: r.accuracy }));
      return {
        id: cfg,
        label: cfg,
        points: pts,
        tone: m.tone,
        marker: m.marker,
      };
    });
  }, [finalData]);

  const factualComparisons = useMemo(() => {
    if (!finalData) return [];
    return [100, 50, 20].map((pct) => {
      const sub = finalData.rows.filter((r) => r.contact_pct === pct);
      const sorted = [...sub].sort((a, b) => b.accuracy - a.accuracy);
      if (sorted.length === 0) return '';
      return `At ${pct}% contact: ${sorted.map((s) => `${s.config} (${formatAccuracy(s.accuracy)})`).join(' vs ')}.`;
    });
  }, [finalData]);

  const speedEntries = useMemo(() => {
    if (!speedData) return { meta: null as SpeedMeta | null, items: [] as { config: string; data: SpeedConfigEntry }[] };
    const meta = speedData._meta;
    const items = Object.entries(speedData)
      .filter(([k]) => k !== '_meta')
      .map(([config, val]) => ({ config, data: val as SpeedConfigEntry }));
    return { meta, items };
  }, [speedData]);

  const confusedPairs = useMemo(() => {
    if (!cmData) return [];
    return topConfusedPairs(cmData.classes, cmData.matrix, 3);
  }, [cmData]);

  if (finalLoading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-10 w-48" />
        <Skeleton className="h-72 w-full" />
        <Skeleton className="h-72 w-full" />
      </div>
    );
  }

  if (finalError) {
    if (finalErrObj instanceof ApiError && finalErrObj.code === 'not_ready') {
      return <EmptyState onRetry={() => refetchFinal()} />;
    }
    return <ErrorState message={finalErrObj instanceof Error ? finalErrObj.message : 'Failed to load results'} onRetry={() => refetchFinal()} />;
  }

  if (!finalData) return null;

  const reportAvailable = health?.artefacts.report ?? true;

  return (
    <div className="space-y-10">
      <div className="space-y-3">
        <h1 className="text-[32px] leading-[40px] font-semibold text-text">Results</h1>
        <div className="flex flex-wrap gap-2">
          <Chip tone="muted">Single seed · no confidence interval</Chip>
          <Chip tone="muted">Rigid-body simulation</Chip>
        </div>
        <nav aria-label="Results sections" className="sticky top-16 z-20 bg-bg/95 py-2 border-b border-border flex flex-wrap gap-4 text-sm">
          <a href="#comparison" className="text-text-muted hover:text-accent min-h-[40px] inline-flex items-center">Comparison</a>
          <a href="#contact" className="text-text-muted hover:text-accent min-h-[40px] inline-flex items-center">Accuracy vs contact</a>
          <a href="#confusion" className="text-text-muted hover:text-accent min-h-[40px] inline-flex items-center">Where it goes wrong</a>
          <a href="#speed" className="text-text-muted hover:text-accent min-h-[40px] inline-flex items-center">Speed</a>
          <a href="#report" className="text-text-muted hover:text-accent min-h-[40px] inline-flex items-center">Full report</a>
        </nav>
      </div>

      <section id="comparison" className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <h2 className="text-xl font-semibold text-text">Comparison</h2>
          <Switch label="View as table" checked={showTable} onChange={setShowTable} />
        </div>
        <Card className="space-y-4">
          {!showTable ? (
            <GroupedBars
              rows={finalData.rows}
              ariaLabel="Final comparison across uniform, mole, and pruned configurations"
            />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left border-collapse">
                <thead>
                  <tr className="border-b border-border text-text-muted">
                    <th className="py-2 pr-4">Config</th>
                    <th className="py-2 pr-4">Sensors</th>
                    <th className="py-2 pr-4">Contact</th>
                    <th className="py-2">Accuracy</th>
                  </tr>
                </thead>
                <tbody>
                  {finalData.rows.map((r, i) => (
                    <tr key={i} className="border-b border-border/60 font-mono text-xs">
                      <td className="py-2 pr-4 text-text">{r.config}</td>
                      <td className="py-2 pr-4 text-text-muted">{r.n_taxels}</td>
                      <td className="py-2 pr-4 text-text-muted">
                        {r.contact_pct === -1 ? 'Pooled' : `${r.contact_pct}%`}
                      </td>
                      <td className="py-2 text-text">{formatAccuracy(r.accuracy)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      </section>

      <section id="contact" className="space-y-4">
        <h2 className="text-xl font-semibold text-text">Accuracy vs contact</h2>
        <Card className="space-y-4">
          <LineChart
            series={lineSeries}
            xDomain={[20, 100]}
            xLabel="Contact (%)"
            yLabel="Test accuracy"
            formatX={(x) => `${x}%`}
            ariaLabel="Test accuracy across 20%, 50%, and 100% contact"
          />
          <ul className="space-y-1 text-sm text-text-muted font-mono">
            {factualComparisons.map((line, i) => (
              <li key={i}>{line}</li>
            ))}
          </ul>
        </Card>
      </section>

      <section id="confusion" className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <h2 className="text-xl font-semibold text-text">Where it goes wrong</h2>
          <div className="flex flex-wrap gap-2">
            <Segmented
              label="Confusion layout"
              value={cmLayout}
              onChange={setCmLayout}
              options={[
                { value: 'uniform', label: 'Uniform' },
                { value: 'mole', label: 'Mole-style' },
              ]}
            />
            <Segmented
              label="Confusion display mode"
              value={cmMode}
              onChange={setCmMode}
              options={[
                { value: 'row_pct', label: 'Row %' },
                { value: 'counts', label: 'Counts' },
              ]}
            />
          </div>
        </div>
        <Card className="space-y-4">
          {cmData ? (
            <>
              <Heatmap
                classes={cmData.classes}
                matrix={cmData.matrix}
                mode={cmMode}
                ariaLabel={`${cmLayout} confusion matrix`}
              />
              <p className="text-xs font-mono text-text-muted">
                {`Most confused pairs (${cmLayout}): ${confusedPairs
                  .map((p) => `${p.actual} -> ${p.predicted} (${p.count})`)
                  .join(' · ')}`}
              </p>
            </>
          ) : (
            <Skeleton className="h-64" />
          )}
        </Card>
      </section>

      <section id="speed" className="space-y-4">
        <h2 className="text-xl font-semibold text-text">Speed</h2>
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <Card className="lg:col-span-6">
            {speedEntries.meta ? (
              <LatencyBars
                items={speedEntries.items.map((i) => ({
                  config: i.config,
                  p95_ms: i.data.end_to_end.p95_ms,
                }))}
                budgetMs={speedEntries.meta.budget_ms}
                ariaLabel="End-to-end p95 latency per configuration"
              />
            ) : (
              <Skeleton className="h-48" />
            )}
          </Card>

          <Card className="lg:col-span-6 space-y-4">
            {speedEntries.meta ? (
              <>
                <div className="overflow-x-auto">
                  <table className="w-full text-xs font-mono text-left border-collapse">
                    <thead>
                      <tr className="border-b border-border text-text-muted">
                        <th className="py-2 pr-3">Config</th>
                        <th className="py-2 pr-3">Model p95</th>
                        <th className="py-2 pr-3">E2E mean</th>
                        <th className="py-2 pr-3">E2E median</th>
                        <th className="py-2 pr-3">E2E p95</th>
                        <th className="py-2">E2E p99</th>
                      </tr>
                    </thead>
                    <tbody>
                      {speedEntries.items.map((item) => (
                        <tr key={item.config} className="border-b border-border/60">
                          <td className="py-2 pr-3 text-text">{item.config}</td>
                          <td className="py-2 pr-3">{formatMs(item.data.model_only.p95_ms)}</td>
                          <td className="py-2 pr-3">{formatMs(item.data.end_to_end.mean_ms)}</td>
                          <td className="py-2 pr-3">{formatMs(item.data.end_to_end.median_ms)}</td>
                          <td className="py-2 pr-3 text-accent">{formatMs(item.data.end_to_end.p95_ms)}</td>
                          <td className="py-2">{formatMs(item.data.end_to_end.p99_ms)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <p className="text-xs font-mono text-text-muted break-words">
                  {`${speedEntries.meta.platform} · ${speedEntries.meta.processor} · Python ${speedEntries.meta.python} · PyTorch ${speedEntries.meta.torch} · ${speedEntries.meta.threads} thread`}
                </p>
                <p className="text-xs text-text-muted">{speedEntries.meta.scope}</p>
              </>
            ) : (
              <Skeleton className="h-48" />
            )}
          </Card>
        </div>
      </section>

      <section id="report" className="space-y-4">
        <h2 className="text-xl font-semibold text-text">Full report</h2>
        <Card className="flex flex-wrap items-center justify-between gap-4">
          <p className="text-sm text-text-muted">
            Download the generated Markdown report with full setup details and tables.
          </p>
          {reportAvailable ? (
            <a href="/api/report" download="REPORT.md">
              <Button variant="secondary" icon={<Download className="w-4 h-4" strokeWidth={1.5} />}>
                Download report (Markdown)
              </Button>
            </a>
          ) : (
            <Tooltip content="REPORT.md has not been generated yet">
              <Button variant="secondary" disabled icon={<Download className="w-4 h-4" strokeWidth={1.5} />}>
                Download report (Markdown)
              </Button>
            </Tooltip>
          )}
        </Card>
      </section>
    </div>
  );
}

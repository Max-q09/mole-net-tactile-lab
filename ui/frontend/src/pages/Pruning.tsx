import React, { useEffect, useMemo, useState } from 'react';
import { Pause, Play, RotateCcw } from 'lucide-react';
import { useLayouts, usePruningCurve, usePruningEval, useSummary } from '../hooks/useApi';
import { useReducedMotion } from '../hooks/useReducedMotion';
import { ApiError } from '../lib/api';
import { formatAccuracy, formatPoints } from '../lib/format';
import { PRUNING_FOOTNOTE } from '../content/copy';
import { LineChart } from '../charts/LineChart';
import { Button } from '../components/Button';
import { Card } from '../components/Card';
import { Chip } from '../components/Chip';
import { NoseCanvas } from '../components/NoseCanvas';
import { Skeleton } from '../components/Skeleton';
import { Slider } from '../components/Slider';
import { EmptyState, ErrorState } from '../components/States';

export default function Pruning() {
  const { data: layouts, isLoading: layLoading } = useLayouts();
  const { data: curve, isLoading: curveLoading, isError: curveError, error: curveErrObj, refetch } = usePruningCurve();
  const { data: summary } = useSummary();
  const reduced = useReducedMotion();

  const [sliderN, setSliderN] = useState<number>(80);
  const [debouncedN, setDebouncedN] = useState<number>(80);
  const [playing, setPlaying] = useState(false);
  const [stopMsg, setStopMsg] = useState<string | null>(null);
  const [initialized, setInitialized] = useState(false);

  useEffect(() => {
    if (curve && !initialized) {
      setSliderN(curve.selected_n);
      setDebouncedN(curve.selected_n);
      setInitialized(true);
    }
  }, [curve, initialized]);

  useEffect(() => {
    const t = window.setTimeout(() => setDebouncedN(sliderN), 120);
    return () => window.clearTimeout(t);
  }, [sliderN]);

  const { data: evalData } = usePruningEval(initialized ? debouncedN : null);

  // Play pruning animation through schedule values
  useEffect(() => {
    if (!playing || !curve) return;
    const schedule = curve.rows.map((r) => r.n_taxels);
    const curIdx = schedule.indexOf(sliderN);
    const nextIdx = curIdx < 0 ? 0 : curIdx + 1;

    const currentRow = curve.rows.find((r) => r.n_taxels === sliderN);
    if (currentRow && !currentRow.passed) {
      setPlaying(false);
      setStopMsg('Stopped: accuracy fell more than 5 points.');
      return;
    }
    if (nextIdx >= schedule.length) {
      setPlaying(false);
      return;
    }

    const delay = reduced ? 50 : 900;
    const id = window.setTimeout(() => {
      const nextN = schedule[nextIdx];
      setSliderN(nextN);
      setDebouncedN(nextN);
      const nextRow = curve.rows.find((r) => r.n_taxels === nextN);
      if (nextRow && !nextRow.passed) {
        setPlaying(false);
        setStopMsg('Stopped: accuracy fell more than 5 points.');
      }
    }, delay);
    return () => window.clearTimeout(id);
  }, [playing, sliderN, curve, reduced]);

  const activeIds = useMemo(() => {
    if (!evalData) return undefined;
    return new Set(evalData.active_ids);
  }, [evalData]);

  if (layLoading || curveLoading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-10 w-64" />
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <Skeleton className="lg:col-span-7 h-96" />
          <Skeleton className="lg:col-span-5 h-96" />
        </div>
      </div>
    );
  }

  if (curveError) {
    if (curveErrObj instanceof ApiError && curveErrObj.code === 'not_ready') {
      return <EmptyState onRetry={() => refetch()} />;
    }
    return <ErrorState message={curveErrObj instanceof Error ? curveErrObj.message : 'Failed to load pruning curve'} onRetry={() => refetch()} />;
  }

  if (!layouts || !curve) return null;

  const refVal = curve.rows[0]?.reference_val_acc ?? 0;
  const thresh = refVal - curve.tolerance_points / 100;
  const firstFail = curve.rows.find((r) => !r.passed);

  const ticks = curve.rows.map((r) => ({
    value: r.n_taxels,
    label: r.n_taxels === curve.selected_n ? `${r.n_taxels} (selected)` : String(r.n_taxels),
  }));

  const startPlay = () => {
    setStopMsg(null);
    setSliderN(80);
    setDebouncedN(80);
    setPlaying(true);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1">
          <h1 className="text-[32px] leading-[40px] font-semibold text-text">Pruning Studio</h1>
          <p className="text-sm text-text-muted">
            Step from 80 down to 10 sensors and observe how accuracy tracks the 5-point tolerance.
          </p>
        </div>
        <div className="flex items-center gap-2">
          {!playing ? (
            <Button onClick={startPlay} icon={<Play className="w-4 h-4" strokeWidth={1.5} />}>
              Play pruning
            </Button>
          ) : (
            <Button variant="secondary" onClick={() => setPlaying(false)} icon={<Pause className="w-4 h-4" strokeWidth={1.5} />}>
              Pause
            </Button>
          )}
          <Button
            variant="ghost"
            onClick={() => {
              setPlaying(false);
              setStopMsg(null);
              setSliderN(curve.selected_n);
              setDebouncedN(curve.selected_n);
            }}
            icon={<RotateCcw className="w-4 h-4" strokeWidth={1.5} />}
          >
            Selected
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <Card className="lg:col-span-7 space-y-5">
          <div className="max-w-[400px] mx-auto">
            <NoseCanvas
              taxels={layouts.mole.taxels}
              activeIds={activeIds}
              colorBy="importance"
              ariaLabel={`Mole nose with ${evalData?.n_taxels ?? sliderN} active sensors`}
            />
          </div>
          <Slider
            label="Active sensors"
            min={10}
            max={80}
            step={5}
            value={sliderN}
            onChange={(n) => {
              setPlaying(false);
              setStopMsg(null);
              setSliderN(n);
            }}
            format={(v) => `${v} sensors`}
            ticks={ticks}
          />
          {stopMsg && (
            <p role="status" className="text-sm text-warn font-medium">
              {stopMsg}
            </p>
          )}
        </Card>

        <div className="lg:col-span-5 space-y-4">
          <Card>
            <LineChart
              series={[
                {
                  id: 'val',
                  label: 'Validation',
                  tone: 'series-1',
                  marker: 'circle',
                  points: curve.rows.map((r) => ({ x: r.n_taxels, y: r.val_acc })),
                },
                {
                  id: 'test',
                  label: 'Test',
                  tone: 'series-1',
                  marker: 'square',
                  dashed: true,
                  points: curve.rows.map((r) => ({ x: r.n_taxels, y: r.test_acc })),
                },
              ]}
              xDomain={[10, 80]}
              xReversed
              xLabel="Active sensors"
              yLabel="Accuracy"
              hLines={[{ y: thresh, label: '5-point tolerance', tone: 'warn' }]}
              markersExtra={
                firstFail
                  ? [{ x: firstFail.n_taxels, y: firstFail.val_acc, label: 'stop', tone: 'warn' }]
                  : []
              }
              highlight={
                evalData
                  ? {
                      x: evalData.n_taxels,
                      y: evalData.val_acc,
                      label: `${evalData.n_taxels}`,
                      warn: !evalData.within_tolerance,
                    }
                  : undefined
              }
              formatX={(x) => `${x}`}
              ariaLabel="Pruning validation and test accuracy curve"
            />
          </Card>

          {evalData && (
            <Card className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-mono text-sm text-text">
                  {`${evalData.n_taxels} sensors · ${formatAccuracy(evalData.val_acc)} validation · ${formatPoints(evalData.delta_pts)} vs full`}
                </span>
                <Chip tone={evalData.within_tolerance ? 'accent' : 'warn'}>
                  {evalData.within_tolerance ? 'Within tolerance' : 'Below tolerance'}
                </Chip>
              </div>
              <div className="text-xs font-mono text-text-muted pt-2 border-t border-border">
                {`Test by contact — 100%: ${formatAccuracy(evalData.test_acc_c100)} · 50%: ${formatAccuracy(evalData.test_acc_c50)} · 20%: ${formatAccuracy(evalData.test_acc_c20)}`}
              </div>
            </Card>
          )}
        </div>
      </div>

      <div className="text-xs text-text-muted space-y-1">
        <p>{PRUNING_FOOTNOTE}</p>
        {summary?.pruned_model_trained && (
          <p className="font-mono">
            {`A separately retrained model with ${summary.selected_n} sensors reaches ${formatAccuracy(summary.acc_c100)} at full touch.`}
          </p>
        )}
      </div>
    </div>
  );
}

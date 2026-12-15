import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { HelpCircle, Play, RotateCcw, Shuffle } from 'lucide-react';
import { useLayouts, useMeta } from '../hooks/useApi';
import { useLabParams } from '../hooks/useLabParams';
import { api, ApiError } from '../lib/api';
import { isTypingTarget } from '../lib/keyboard';
import type { LayoutName, TouchRequest, TouchResponse } from '../lib/types';
import { Button } from '../components/Button';
import { Card } from '../components/Card';
import { Chip } from '../components/Chip';
import { HistoryStrip, type HistoryItem } from '../components/HistoryStrip';
import { NoseCanvas } from '../components/NoseCanvas';
import { ObjectPicker } from '../components/ObjectPicker';
import { OffsetPad } from '../components/OffsetPad';
import { ResultCard } from '../components/ResultCard';
import { Segmented } from '../components/Segmented';
import { ShortcutsDialog } from '../components/ShortcutsDialog';
import { Skeleton } from '../components/Skeleton';
import { Slider } from '../components/Slider';
import { EmptyState, ErrorState } from '../components/States';
import { Switch } from '../components/Switch';

export default function Lab() {
  const { data: meta, isLoading: metaLoading, isError: metaError, error: metaErrObj, refetch: refetchMeta } = useMeta();
  const { data: layouts, isLoading: layLoading } = useLayouts();
  const { params, setParams, resetParams } = useLabParams(meta);

  const [liveUpdate, setLiveUpdate] = useState(true);
  const [compareMode, setCompareMode] = useState(false);
  const [shortcutsOpen, setShortcutsOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [fieldError, setFieldError] = useState<string | null>(null);
  const [results, setResults] = useState<TouchResponse[]>([]);
  const [pulseKey, setPulseKey] = useState(0);
  const [history, setHistory] = useState<HistoryItem[]>([]);

  const abortRef = useRef<AbortController | null>(null);
  const histIdRef = useRef(1);
  const didInitialRef = useRef(false);

  const availableLayouts = useMemo<LayoutName[]>(() => {
    if (!meta) return ['mole'];
    return (['uniform', 'mole', 'pruned'] as LayoutName[]).filter((l) => meta.layouts[l]?.available);
  }, [meta]);

  const buildRequest = useCallback(
    (layout: LayoutName, overrideSeed?: number, randomize = false): TouchRequest | null => {
      if (!params) return null;
      return {
        class_name: params.obj,
        layout,
        contact_pct: params.contact,
        arc_start: params.contact === 100 || params.arc === 'auto' ? null : params.arc,
        seed: overrideSeed ?? params.seed,
        randomize,
        scale: params.scale,
        yaw_deg: params.yaw,
        pitch_deg: params.pitch,
        roll_deg: params.roll,
        offset_x_cm: params.ox,
        offset_y_cm: params.oy,
        gap_cm: params.gap,
      };
    },
    [params],
  );

  const runTouch = useCallback(
    async (opts?: { randomize?: boolean; newSeed?: boolean; pushHistory?: boolean }) => {
      if (!params || !meta) return;
      if (abortRef.current) abortRef.current.abort();
      const ctrl = new AbortController();
      abortRef.current = ctrl;

      const seedToUse = opts?.newSeed ? Math.floor(Math.random() * 1_000_000) : params.seed;
      if (opts?.newSeed) setParams({ seed: seedToUse });

      const targetLayouts = compareMode ? availableLayouts : [params.layout];
      setLoading(true);
      setFieldError(null);

      try {
        const resList = await Promise.all(
          targetLayouts.map((lay) => {
            const body = buildRequest(lay, seedToUse, Boolean(opts?.randomize));
            return api<TouchResponse>('/touch', {
              method: 'POST',
              body: JSON.stringify(body),
              signal: ctrl.signal,
            });
          }),
        );
        if (ctrl.signal.aborted) return;

        setResults(resList);
        setPulseKey((k) => k + 1);

        const primary = resList[0];
        if (opts?.randomize && primary) {
          const p = primary.pose_used;
          setParams({
            scale: p.scale,
            yaw: Number(p.yaw_deg.toFixed(0)),
            pitch: Number(p.pitch_deg.toFixed(0)),
            roll: Number(p.roll_deg.toFixed(0)),
            ox: Number(p.offset_x_cm.toFixed(2)),
            oy: Number(p.offset_y_cm.toFixed(2)),
            gap: Number(p.gap_cm.toFixed(2)),
            seed: seedToUse,
          });
        }

        if (opts?.pushHistory && primary) {
          const reqUsed = buildRequest(primary.layout, seedToUse, false);
          if (reqUsed) {
            const item: HistoryItem = { id: histIdRef.current++, request: reqUsed, response: primary };
            setHistory((prev) => [item, ...prev].slice(0, 8));
          }
        }
      } catch (e) {
        if ((e as Error).name === 'AbortError') return;
        if (e instanceof ApiError) {
          setFieldError(e.message);
        } else {
          setFieldError(e instanceof Error ? e.message : 'Touch request failed');
        }
      } finally {
        if (!ctrl.signal.aborted) setLoading(false);
      }
    },
    [params, meta, compareMode, availableLayouts, buildRequest, setParams],
  );

  // Initial touch + live debounced updates
  useEffect(() => {
    if (!params || !meta) return;
    if (!didInitialRef.current) {
      didInitialRef.current = true;
      void runTouch({ pushHistory: false });
      return;
    }
    if (!liveUpdate) return;
    const t = window.setTimeout(() => {
      void runTouch({ pushHistory: false });
    }, 200);
    return () => window.clearTimeout(t);
  }, [params, liveUpdate, compareMode, meta]); // eslint-disable-line react-hooks/exhaustive-deps

  // Keyboard shortcuts
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (isTypingTarget(e.target)) return;
      const k = e.key.toLowerCase();
      if (k === 't') {
        e.preventDefault();
        void runTouch({ newSeed: true, pushHistory: true });
      } else if (k === 'r') {
        e.preventDefault();
        void runTouch({ newSeed: true, randomize: true, pushHistory: true });
      } else if (e.key === '1' && meta?.layouts.uniform.available) {
        setParams({ layout: 'uniform' });
      } else if (e.key === '2' && meta?.layouts.mole.available) {
        setParams({ layout: 'mole' });
      } else if (e.key === '3' && meta?.layouts.pruned.available) {
        setParams({ layout: 'pruned' });
      } else if (e.key === '?') {
        e.preventDefault();
        setShortcutsOpen((o) => !o);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [runTouch, meta, setParams]);

  if (metaLoading || layLoading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-10 w-48" />
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <Skeleton className="lg:col-span-4 h-[520px]" />
          <Skeleton className="lg:col-span-8 h-[520px]" />
        </div>
      </div>
    );
  }

  if (metaError) {
    if (metaErrObj instanceof ApiError && metaErrObj.code === 'not_ready') {
      return <EmptyState onRetry={() => refetchMeta()} />;
    }
    return <ErrorState message={metaErrObj instanceof Error ? metaErrObj.message : 'Failed to load metadata'} onRetry={() => refetchMeta()} />;
  }

  if (!meta || !layouts || !params) return null;

  const nKeep = Math.round((params.contact / 100) * meta.n_rows);
  const maxArc = meta.n_rows - nKeep;
  const prunedIds = layouts.pruned ? new Set(layouts.pruned.taxels.map((t) => t.id)) : undefined;

  const taxelsForLayout = (lay: LayoutName) => {
    if (lay === 'uniform') return layouts.uniform.taxels;
    return layouts.mole.taxels;
  };

  const controlsContent = (
    <div className="space-y-5">
      <ObjectPicker
        classes={meta.classes}
        value={params.obj}
        onChange={(obj) => setParams({ obj })}
      />

      <div className="space-y-4 pt-3 border-t border-border">
        <Slider
          label="Yaw"
          min={meta.pose_limits.yaw_deg[0]}
          max={meta.pose_limits.yaw_deg[1]}
          step={1}
          value={params.yaw}
          onChange={(yaw) => setParams({ yaw })}
          format={(v) => `${Math.round(v)}°`}
        />
        <Slider
          label="Pitch"
          min={meta.pose_limits.pitch_deg[0]}
          max={meta.pose_limits.pitch_deg[1]}
          step={1}
          value={params.pitch}
          onChange={(pitch) => setParams({ pitch })}
          format={(v) => `${Math.round(v)}°`}
        />
        <Slider
          label="Roll"
          min={meta.pose_limits.roll_deg[0]}
          max={meta.pose_limits.roll_deg[1]}
          step={1}
          value={params.roll}
          onChange={(roll) => setParams({ roll })}
          format={(v) => `${Math.round(v)}°`}
        />
        <OffsetPad
          x={params.ox}
          y={params.oy}
          maxCm={meta.pose_limits.offset_max_cm}
          onChange={(ox, oy) => setParams({ ox, oy })}
        />
        <Slider
          label="Gap"
          min={meta.pose_limits.gap_cm[0]}
          max={meta.pose_limits.gap_cm[1]}
          step={0.05}
          value={params.gap}
          onChange={(gap) => setParams({ gap })}
          format={(v) => `${v.toFixed(2)} cm`}
        />
        <div className="flex flex-col gap-1.5">
          <span className="text-sm font-medium text-text">Size</span>
          <Segmented
            label="Object size"
            value={String(params.scale)}
            onChange={(s) => setParams({ scale: Number(s) })}
            options={meta.scale_variants.map((s) => ({
              value: String(s),
              label: `${s.toFixed(1)}×`,
            }))}
          />
        </div>
      </div>

      <div className="space-y-3 pt-3 border-t border-border">
        <span className="text-sm font-medium text-text block">Contact</span>
        <Segmented
          label="Contact percentage"
          value={String(params.contact)}
          onChange={(v) => setParams({ contact: Number(v) as 100 | 50 | 20, arc: 'auto' })}
          options={meta.contact_pcts.map((p) => ({
            value: String(p),
            label: `${p}%`,
          }))}
        />
        {params.contact < 100 && (
          <div className="space-y-2">
            <Switch
              label="Auto"
              checked={params.arc === 'auto'}
              onChange={(auto) => setParams({ arc: auto ? 'auto' : 0 })}
            />
            {params.arc !== 'auto' && (
              <Slider
                label="Contact position"
                min={0}
                max={maxArc}
                step={1}
                value={params.arc}
                onChange={(arc) => setParams({ arc })}
                format={(v) => `ray ${v}`}
              />
            )}
          </div>
        )}
      </div>

      <div className="space-y-3 pt-3 border-t border-border">
        <span className="text-sm font-medium text-text block">Layout</span>
        <Segmented
          label="Sensor layout"
          value={params.layout}
          onChange={(layout) => setParams({ layout })}
          options={[
            {
              value: 'uniform',
              label: 'Uniform',
              disabled: !meta.layouts.uniform.available,
              title: !meta.layouts.uniform.available ? 'Uniform model not loaded' : undefined,
            },
            {
              value: 'mole',
              label: 'Mole-style',
              disabled: !meta.layouts.mole.available,
              title: !meta.layouts.mole.available ? 'Mole model not loaded' : undefined,
            },
            {
              value: 'pruned',
              label: 'Pruned',
              disabled: !meta.layouts.pruned.available,
              title: !meta.layouts.pruned.available ? 'No pruned layout available' : undefined,
            },
          ]}
        />
      </div>

      <div className="space-y-2 pt-3 border-t border-border">
        <div className="flex flex-wrap gap-2">
          <Button
            onClick={() => void runTouch({ newSeed: true, pushHistory: true })}
            loading={loading}
            icon={<Play className="w-4 h-4" strokeWidth={1.5} />}
          >
            Touch
          </Button>
          <Button
            variant="secondary"
            onClick={() => void runTouch({ newSeed: true, randomize: true, pushHistory: true })}
            icon={<Shuffle className="w-4 h-4" strokeWidth={1.5} />}
          >
            Random pose
          </Button>
          <Button
            variant="ghost"
            onClick={() => resetParams()}
            icon={<RotateCcw className="w-4 h-4" strokeWidth={1.5} />}
          >
            Reset
          </Button>
        </div>
        <Switch label="Live update" checked={liveUpdate} onChange={setLiveUpdate} />
        <Switch label="Compare layouts" checked={compareMode} onChange={setCompareMode} />
      </div>

      {fieldError && (
        <p role="alert" className="text-xs text-danger border border-danger rounded-sm bg-surface-2 p-2.5">
          {fieldError}
        </p>
      )}
    </div>
  );

  return (
    <div className="space-y-6 pb-16 lg:pb-0">
      <div className="flex items-center justify-between gap-4">
        <div>
          <h1 className="text-[32px] leading-[40px] font-semibold text-text">Touch Lab</h1>
          <p className="text-sm text-text-muted">
            Position an object, simulate contact, and inspect the live CNN prediction.
          </p>
        </div>
        <Button
          variant="ghost"
          onClick={() => setShortcutsOpen(true)}
          aria-label="Keyboard shortcuts"
          icon={<HelpCircle className="w-4 h-4" strokeWidth={1.5} />}
        >
          Shortcuts (?)
        </Button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="order-1 lg:order-2 lg:col-span-8 space-y-6">
          {compareMode && (
            <div className="flex items-center gap-2">
              <Chip tone="accent">Same touch, three layouts</Chip>
            </div>
          )}

          {compareMode ? (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {(results.length > 0 ? results : []).map((res) => (
                <div key={res.layout} className="space-y-3">
                  <Card className="space-y-2">
                    <div className="flex items-center justify-between text-xs font-mono text-text-muted">
                      <span className="capitalize font-semibold text-text">{res.layout}</span>
                      <span>{`${res.n_taxels} sensors`}</span>
                    </div>
                    <NoseCanvas
                      taxels={taxelsForLayout(res.layout)}
                      values={res.values}
                      activeIds={res.layout === 'pruned' ? prunedIds : undefined}
                      colorBy="value"
                      arc={res.arc}
                      pulseKey={pulseKey}
                      ariaLabel={`${res.layout} touch map`}
                    />
                  </Card>
                  <ResultCard result={res} budgetMs={100} />
                </div>
              ))}
            </div>
          ) : (
            <>
              <Card className="space-y-3">
                <div className="max-w-[420px] min-w-[300px] w-full mx-auto">
                  <NoseCanvas
                    taxels={taxelsForLayout(params.layout)}
                    values={results[0]?.values}
                    activeIds={params.layout === 'pruned' ? prunedIds : undefined}
                    colorBy="value"
                    arc={results[0]?.arc}
                    pulseKey={pulseKey}
                    ariaLabel="Live touch sensor map"
                  />
                </div>
                <div className="flex items-center justify-center gap-3 text-xs text-text-muted">
                  <span className="font-mono">0</span>
                  <div className="w-32 h-2 rounded-sm bg-gradient-to-r from-surface-2 to-accent border border-border" />
                  <span className="font-mono">1 pressure</span>
                </div>
              </Card>

              <ResultCard result={results[0] ?? null} budgetMs={100} />
            </>
          )}

          <HistoryStrip
            items={history}
            onSelect={(item) => {
              const r = item.request;
              setParams({
                obj: r.class_name,
                layout: r.layout,
                contact: r.contact_pct,
                arc: r.arc_start === null ? 'auto' : r.arc_start,
                yaw: r.yaw_deg,
                pitch: r.pitch_deg,
                roll: r.roll_deg,
                ox: r.offset_x_cm,
                oy: r.offset_y_cm,
                gap: r.gap_cm,
                scale: r.scale,
                seed: r.seed,
              });
              setResults([item.response]);
            }}
          />
        </div>

        <aside className="order-2 lg:order-1 lg:col-span-4 lg:sticky lg:top-20 lg:max-h-[calc(100vh-6rem)] lg:overflow-y-auto">
          <Card>{controlsContent}</Card>
        </aside>
      </div>

      <div className="lg:hidden fixed bottom-0 inset-x-0 z-30 border-t border-border bg-surface px-4 py-2 flex items-center justify-between">
        <span className="text-xs font-mono text-text-muted capitalize">
          {`${params.obj} · ${params.layout}`}
        </span>
        <Button
          onClick={() => void runTouch({ newSeed: true, pushHistory: true })}
          loading={loading}
          icon={<Play className="w-4 h-4" strokeWidth={1.5} />}
        >
          Touch
        </Button>
      </div>

      <ShortcutsDialog open={shortcutsOpen} onClose={() => setShortcutsOpen(false)} />
    </div>
  );
}

import React, { useMemo, useState } from 'react';
import { useLayouts, useMeta } from '../hooks/useApi';
import { ApiError } from '../lib/api';
import { NOSE_FACTS } from '../content/copy';
import { Card } from '../components/Card';
import { NoseCanvas } from '../components/NoseCanvas';
import { Segmented } from '../components/Segmented';
import { Skeleton } from '../components/Skeleton';
import { EmptyState, ErrorState } from '../components/States';

export default function Nose() {
  const [mode, setMode] = useState<'layout' | 'importance'>('layout');
  const { data: layouts, isLoading, isError, error, refetch } = useLayouts();
  const { data: meta } = useMeta();

  const prunedIds = useMemo(() => {
    if (!layouts?.pruned) return null;
    return new Set(layouts.pruned.taxels.map((t) => t.id));
  }, [layouts]);

  if (isLoading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-10 w-56" />
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <Skeleton className="h-80" />
          <Skeleton className="h-80" />
          <Skeleton className="h-80" />
        </div>
      </div>
    );
  }

  if (isError) {
    if (error instanceof ApiError && error.code === 'not_ready') {
      return <EmptyState onRetry={() => refetch()} />;
    }
    return <ErrorState message={error instanceof Error ? error.message : 'Failed to load layouts'} onRetry={() => refetch()} />;
  }

  if (!layouts) return null;

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1">
          <h1 className="text-[32px] leading-[40px] font-semibold text-text">Sensor Layouts</h1>
          <p className="text-sm text-text-muted">
            Compare the 80-sensor uniform layout, the mole-inspired layout, and the pruned subset.
          </p>
        </div>
        <Segmented
          label="Colour mode"
          value={mode}
          onChange={setMode}
          options={[
            { value: 'layout', label: 'Layout' },
            { value: 'importance', label: 'Importance' },
          ]}
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <Card className="flex flex-col gap-3">
          <div className="flex items-baseline justify-between">
            <h2 className="text-lg font-semibold text-text">Uniform</h2>
            <span className="font-mono text-xs text-text-muted">
              {`${layouts.uniform.taxels.length} sensors`}
            </span>
          </div>
          <NoseCanvas
            taxels={layouts.uniform.taxels}
            colorBy="none"
            ariaLabel="Uniform 80-sensor layout"
          />
          {mode === 'importance' && (
            <p className="text-xs text-text-muted">no importance score (not ranked)</p>
          )}
        </Card>

        <Card className="flex flex-col gap-3">
          <div className="flex items-baseline justify-between">
            <h2 className="text-lg font-semibold text-text">Mole-style</h2>
            <span className="font-mono text-xs text-text-muted">
              {`${layouts.mole.taxels.length} sensors`}
            </span>
          </div>
          <NoseCanvas
            taxels={layouts.mole.taxels}
            colorBy={mode === 'importance' ? 'importance' : 'none'}
            ariaLabel="Mole-style 80-sensor layout"
          />
        </Card>

        <Card className="flex flex-col gap-3">
          <div className="flex items-baseline justify-between">
            <h2 className="text-lg font-semibold text-text">Pruned</h2>
            <span className="font-mono text-xs text-text-muted">
              {layouts.pruned
                ? `${layouts.pruned.taxels.length} sensors`
                : `${meta?.selected_n ?? 80} sensors`}
            </span>
          </div>
          {layouts.pruned && prunedIds ? (
            <NoseCanvas
              taxels={layouts.mole.taxels}
              activeIds={prunedIds}
              colorBy={mode === 'importance' ? 'importance' : 'none'}
              ariaLabel={`Pruned ${layouts.pruned.taxels.length}-sensor layout`}
            />
          ) : (
            <div className="flex-1 min-h-[240px] rounded-sm border border-dashed border-border bg-surface-2 flex items-center justify-center p-6 text-center text-sm text-text-muted">
              No pruning was possible — all 80 sensors were needed.
            </div>
          )}
        </Card>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 md:gap-6">
        {NOSE_FACTS.map((fact) => (
          <Card key={fact.title} className="space-y-1.5">
            <h3 className="text-base font-semibold text-text">{fact.title}</h3>
            <p className="text-sm text-text-muted">{fact.body}</p>
          </Card>
        ))}
      </div>
    </div>
  );
}

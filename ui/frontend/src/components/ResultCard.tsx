import React from 'react';
import { Card } from './Card';
import { Chip } from './Chip';
import { formatAccuracy, formatMs } from '../lib/format';
import type { TouchResponse } from '../lib/types';

export function ResultCard({
  result,
  budgetMs,
}: {
  result: TouchResponse | null;
  budgetMs: number;
}) {
  if (!result) {
    return (
      <Card>
        <p className="text-sm text-text-muted">Press Touch to simulate contact and run the classifier.</p>
      </Card>
    );
  }

  if (result.no_contact || !result.prediction) {
    return (
      <Card aria-live="polite" className="border-warn">
        <div className="flex flex-col gap-2">
          <Chip tone="warn">No contact</Chip>
          <p className="text-sm text-text">
            No contact — move the object closer to the nose (reduce the offset or gap).
          </p>
        </div>
      </Card>
    );
  }

  const pred = result.prediction;
  const pctInt = Math.round(pred.confidence * 100);
  const infPct = Math.min(100, (result.inference_ms / budgetMs) * 100);

  return (
    <Card
      aria-live="polite"
      aria-label={`Predicted ${pred.class_name}, ${pctInt} percent confidence`}
      className="flex flex-col gap-4"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-baseline gap-3">
          <h2 className="text-2xl font-semibold capitalize text-text">{pred.class_name}</h2>
          <span className="font-mono text-2xl font-semibold text-accent">
            {formatAccuracy(pred.confidence)}
          </span>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {result.correct ? (
            <Chip tone="accent">Correct</Chip>
          ) : (
            <Chip tone="danger">{`Incorrect — actual: ${result.true_class}`}</Chip>
          )}
          {result.inference_only && (
            <Chip tone="warn">Inference-only estimate (pruned mask applied to the full model)</Chip>
          )}
        </div>
      </div>

      <div className="flex flex-col gap-1.5">
        {pred.probabilities.map((item, idx) => (
          <div key={item.class_name} className="flex items-center gap-2 text-xs">
            <span className="w-20 capitalize text-text-muted truncate">{item.class_name}</span>
            <div className="flex-1 h-2.5 rounded-sm bg-surface-2 overflow-hidden">
              <div
                className={idx === 0 ? 'h-full bg-accent' : 'h-full bg-text-muted opacity-40'}
                style={{ width: `${Math.max(1, item.p * 100)}%` }}
              />
            </div>
            <span className="w-14 text-right font-mono text-text">{formatAccuracy(item.p)}</span>
          </div>
        ))}
      </div>

      <div className="flex flex-col gap-1.5 pt-2 border-t border-border text-xs font-mono text-text-muted">
        <div className="flex flex-wrap gap-x-3 gap-y-1">
          <span>{`Touched ${result.hit_count} of ${result.n_taxels} sensors`}</span>
          <span>·</span>
          <span>{`Model prediction ${formatMs(result.inference_ms)}`}</span>
          <span>·</span>
          <span>{`Simulation ${formatMs(result.simulate_ms)}`}</span>
        </div>
        <div className="w-full h-1 rounded-sm bg-surface-2 overflow-hidden">
          <div className="h-full bg-accent" style={{ width: `${infPct}%` }} />
        </div>
      </div>
    </Card>
  );
}

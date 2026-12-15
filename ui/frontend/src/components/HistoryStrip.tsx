import React from 'react';
import { Check, X } from 'lucide-react';
import type { TouchRequest, TouchResponse } from '../lib/types';

export interface HistoryItem {
  id: number;
  request: TouchRequest;
  response: TouchResponse;
}

export function HistoryStrip({
  items,
  onSelect,
}: {
  items: HistoryItem[];
  onSelect: (item: HistoryItem) => void;
}) {
  if (items.length === 0) return null;

  return (
    <div className="flex flex-col gap-2">
      <span className="text-xs font-medium text-text-muted uppercase tracking-wider">Recent touches</span>
      <div className="flex flex-wrap gap-2">
        {items.map((item) => {
          const r = item.response;
          const label = r.prediction ? r.prediction.class_name : 'no contact';
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelect(item)}
              className="flex flex-col items-center gap-1 rounded-sm border border-border bg-surface p-2 hover:bg-surface-2 min-w-[72px] min-h-[72px]"
              aria-label={`Restore ${r.true_class} touch (${label})`}
            >
              <svg width="56" height="56" viewBox="0 0 10 22" aria-hidden="true" className="bg-surface-2 rounded-sm">
                {r.values.map((row, ri) =>
                  row.map((val, ci) =>
                    val > 0 ? (
                      <rect
                        key={`${ri}-${ci}`}
                        x={ci}
                        y={ri}
                        width={1}
                        height={1}
                        fill="var(--accent)"
                        opacity={Math.max(0.2, val)}
                      />
                    ) : null,
                  ),
                )}
              </svg>
              <span className="inline-flex items-center gap-1 text-[11px] font-medium capitalize text-text">
                {r.correct === true && <Check className="w-3 h-3 text-accent" strokeWidth={1.5} />}
                {r.correct === false && <X className="w-3 h-3 text-danger" strokeWidth={1.5} />}
                <span>{label}</span>
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

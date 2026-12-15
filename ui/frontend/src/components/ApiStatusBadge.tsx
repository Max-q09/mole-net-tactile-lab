import React from 'react';
import clsx from 'clsx';
import { useHealth } from '../hooks/useApi';
import { Tooltip } from './Tooltip';

export function ApiStatusBadge() {
  const { data, isLoading, isError } = useHealth();

  let dotClass = 'bg-text-muted';
  let label = 'Connecting…';
  let tip = 'Checking backend status…';

  if (isError) {
    dotClass = 'bg-danger';
    label = 'Offline';
    tip = 'Backend unreachable';
  } else if (!isLoading && data) {
    dotClass = 'bg-accent';
    label = 'Live';
    const loaded = Object.entries(data.models)
      .filter(([, ok]) => ok)
      .map(([name]) => name);
    tip = loaded.length > 0 ? `Loaded models: ${loaded.join(', ')}` : 'No models loaded';
  }

  return (
    <Tooltip content={tip}>
      <button
        type="button"
        className="inline-flex items-center gap-2 rounded-sm border border-border bg-surface-2 px-2.5 min-h-[40px] text-xs font-medium text-text"
        aria-label={`API status: ${label}. ${tip}`}
      >
        <span className={clsx('w-2 h-2 rounded-full', dotClass)} aria-hidden="true" />
        <span>{label}</span>
      </button>
    </Tooltip>
  );
}

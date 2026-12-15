import React from 'react';
import { AlertCircle, RefreshCw, Terminal, WifiOff } from 'lucide-react';
import { Button } from './Button';
import { Card } from './Card';

export function EmptyState({ onRetry }: { onRetry?: () => void }) {
  return (
    <Card className="flex flex-col items-start gap-3">
      <div className="flex items-center gap-2 text-text font-semibold text-lg">
        <Terminal className="w-5 h-5 text-accent" strokeWidth={1.5} aria-hidden="true" />
        <span>No results yet</span>
      </div>
      <p className="text-sm text-text-muted">Run the pipeline first:</p>
      <pre className="w-full overflow-x-auto rounded-sm bg-surface-2 border border-border p-3 text-xs font-mono text-text">
        python -m molenet.cli all
      </pre>
      {onRetry && (
        <Button variant="secondary" onClick={onRetry} icon={<RefreshCw className="w-4 h-4" strokeWidth={1.5} />}>
          Retry
        </Button>
      )}
    </Card>
  );
}

export function ErrorState({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <Card className="flex flex-col items-start gap-3 border-danger">
      <div className="flex items-center gap-2 text-danger font-semibold text-lg">
        <AlertCircle className="w-5 h-5" strokeWidth={1.5} aria-hidden="true" />
        <span>Unable to load data</span>
      </div>
      <p className="text-sm text-text">{message}</p>
      {onRetry && (
        <Button variant="secondary" onClick={onRetry} icon={<RefreshCw className="w-4 h-4" strokeWidth={1.5} />}>
          Retry
        </Button>
      )}
    </Card>
  );
}

export function OfflineState({ onRetry }: { onRetry?: () => void }) {
  return (
    <div
      role="status"
      className="w-full border-b border-danger bg-surface px-4 md:px-6 py-4"
    >
      <div className="mx-auto max-w-page flex flex-col gap-3">
        <div className="flex items-center gap-2 text-danger font-semibold">
          <WifiOff className="w-5 h-5" strokeWidth={1.5} aria-hidden="true" />
          <span>The Mole-Net backend is not running.</span>
        </div>
        <pre className="w-full overflow-x-auto rounded-sm bg-surface-2 border border-border p-3 text-xs font-mono text-text">
          PYTHONPATH=src:. uvicorn ui.backend.app:create_app --factory --port 8000
        </pre>
        {onRetry && (
          <div>
            <Button variant="secondary" onClick={onRetry} icon={<RefreshCw className="w-4 h-4" strokeWidth={1.5} />}>
              Retry
            </Button>
          </div>
        )}
      </div>
    </div>
  );
}

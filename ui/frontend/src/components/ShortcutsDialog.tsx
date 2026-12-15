import React, { useEffect, useRef } from 'react';
import { X } from 'lucide-react';

export function ShortcutsDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const closeRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    closeRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  const rows = [
    { key: 'T', desc: 'Simulate touch' },
    { key: 'R', desc: 'Random pose' },
    { key: '1', desc: 'Select Uniform layout' },
    { key: '2', desc: 'Select Mole-style layout' },
    { key: '3', desc: 'Select Pruned layout' },
    { key: '?', desc: 'Toggle this shortcuts dialog' },
  ];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-bg/80 p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Keyboard shortcuts"
    >
      <div className="w-full max-w-sm rounded-md border border-border bg-surface p-5 shadow-1">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-lg font-semibold text-text">Keyboard shortcuts</h2>
          <button
            ref={closeRef}
            type="button"
            onClick={onClose}
            aria-label="Close shortcuts dialog"
            className="inline-flex items-center justify-center min-w-[40px] min-h-[40px] rounded-sm border border-border bg-surface-2 text-text"
          >
            <X className="w-4 h-4" strokeWidth={1.5} />
          </button>
        </div>
        <dl className="space-y-2 text-sm">
          {rows.map((r) => (
            <div key={r.key} className="flex items-center justify-between">
              <dt className="text-text-muted">{r.desc}</dt>
              <dd className="font-mono rounded-sm border border-border bg-surface-2 px-2 py-0.5 text-xs text-text">
                {r.key}
              </dd>
            </div>
          ))}
        </dl>
      </div>
    </div>
  );
}

import React from 'react';
import { ArrowRight } from 'lucide-react';
import { DESIGN_CHOICES, PIPELINE_PHASES, TOOLS_LIST } from '../content/method';
import { VERBATIM_LIMITATION_TEXT } from '../content/copy';
import { Card } from '../components/Card';

export default function Method() {
  return (
    <div className="space-y-10">
      <div className="space-y-1">
        <h1 className="text-[32px] leading-[40px] font-semibold text-text">Method and Limits</h1>
        <p className="text-sm text-text-muted">
          How Mole-Net simulates touch, trains its compact CNNs, and evaluates sensor pruning.
        </p>
      </div>

      <section aria-label="Pipeline diagram" className="space-y-4">
        <h2 className="text-xl font-semibold text-text">Pipeline</h2>
        <div className="grid grid-cols-1 md:grid-cols-5 gap-3 items-stretch">
          {PIPELINE_PHASES.map((phase, idx) => (
            <div key={phase.step} className="flex items-stretch gap-2">
              <Card className="flex-1 flex flex-col gap-1.5">
                <span className="font-mono text-xs text-accent">{`Phase ${phase.step}`}</span>
                <h3 className="text-sm font-semibold text-text">{phase.title}</h3>
                <p className="text-xs text-text-muted">{phase.detail}</p>
              </Card>
              {idx < PIPELINE_PHASES.length - 1 && (
                <div className="hidden md:flex items-center text-text-muted" aria-hidden="true">
                  <ArrowRight className="w-4 h-4" strokeWidth={1.5} />
                </div>
              )}
            </div>
          ))}
        </div>
      </section>

      <section aria-label="Tools used" className="space-y-4">
        <h2 className="text-xl font-semibold text-text">Tools</h2>
        <Card>
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left border-collapse">
              <thead>
                <tr className="border-b border-border text-text-muted">
                  <th className="py-2 pr-4">Tool</th>
                  <th className="py-2">Role</th>
                </tr>
              </thead>
              <tbody>
                {TOOLS_LIST.map((row) => (
                  <tr key={row.tool} className="border-b border-border/60">
                    <td className="py-2 pr-4 font-mono text-xs text-text">{row.tool}</td>
                    <td className="py-2 text-text-muted">{row.role}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      </section>

      <section aria-label="Key design choices" className="space-y-4">
        <h2 className="text-xl font-semibold text-text">Key design choices</h2>
        <Card>
          <ul className="list-disc pl-5 space-y-1.5 text-sm text-text-muted">
            {DESIGN_CHOICES.map((c) => (
              <li key={c}>{c}</li>
            ))}
          </ul>
        </Card>
      </section>

      <section aria-label="Limitations" className="space-y-4">
        <h2 className="text-xl font-semibold text-text">Limitations</h2>
        <Card className="border-l-4 border-l-warn">
          <p className="text-sm text-text">{VERBATIM_LIMITATION_TEXT}</p>
        </Card>
      </section>
    </div>
  );
}

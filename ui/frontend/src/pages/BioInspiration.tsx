import React from 'react';
import { Card } from '../components/Card';
import { Chip } from '../components/Chip';
import { TactileDemo } from '../components/TactileDemo';
import { WrapSchematic } from '../components/WrapSchematic';

const PATHWAY_STAGES = [
  {
    stage: '01',
    bioTitle: 'Eimer’s Organ Deflection',
    bioDetail: '~25,000 mechanosensory domes across 22 fleshy nasal rays deform upon object contact.',
    engTitle: 'PyBullet Ray-Cast Depth',
    engDetail: '80 static z-axis rays (0 to 2.5 cm) measure surface proximity: value = 1 − d / reach.',
    tone: 'series-1',
  },
  {
    stage: '02',
    bioTitle: 'Foveated Ray Topology',
    bioDetail: 'Rays 1–10 scan wide peripheral space; Ray 11 (central pair) concentrates receptor density.',
    engTitle: '22 × 10 Foveated Grid',
    engDetail: 'Central rows 10–11 carry 10 taxels each (0.2–1.2 cm); outer 20 rays carry 3 taxels each.',
    tone: 'series-1',
  },
  {
    stage: '03',
    bioTitle: 'Trigeminal Afferent Firing',
    bioDetail: 'Merkel cell–neurite complexes and lamellated corpuscles encode contact depth and edges.',
    engTitle: '2-Channel Tensor Encoding',
    engDetail: 'Channel 0 = clipped pressure [0, 1] (+ σ=0.02 noise); Channel 1 = active taxel mask.',
    tone: 'series-2',
  },
  {
    stage: '04',
    bioTitle: 'Brainstem → VPm → S1 Cortex',
    bioDetail: 'Trigeminal nuclei relay spatially ordered ray maps to somatosensory cortex (S1).',
    engTitle: '2D CNN Spatial Integration',
    engDetail: '3×3 Conv2d layers over adjacent ray rows preserve neighborhood topology without wrap-around.',
    tone: 'series-2',
  },
  {
    stage: '05',
    bioTitle: 'Cortical Magnification & Selection',
    bioDetail: 'Disproportionate S1 territory is allocated to high-information foveal receptors.',
    engTitle: 'ANOVA Pruning (80 → N)',
    engDetail: 'F-score ranks taxels by class separability; weakest sensors are pruned within 5-pt tolerance.',
    tone: 'series-3',
  },
];

const MAPPING_TABLE = [
  {
    feature: 'Appendage count',
    bio: '22 nasal rays (11 left, 11 right)',
    robotic: '22 rows (k = 0..21; L: 0–10, R: 11–21)',
  },
  {
    feature: 'Tactile fovea',
    bio: 'Central Ray 11 pair (~25% of all nerve fibers)',
    robotic: 'Rows 10 & 11 at −90° ± 6.75° with 10 taxels/ray',
  },
  {
    feature: 'Peripheral rays',
    bio: 'Outer rays 1–10 (coarser spatial sampling)',
    robotic: '20 outer rays (13.5° fan step) with 3 taxels/ray',
  },
  {
    feature: 'Partial / off-center contact',
    bio: 'Rapid saccadic touches (~200 ms) often engage a subset of rays',
    robotic: 'Contiguous ray arcs: 100% (22), 50% (11), 20% (4) rays',
  },
  {
    feature: 'Actuation / catching',
    bio: 'Active muscular ray movement & prey handling',
    robotic: 'Not replicated — Mole-Net adopts sensor-layout geometry only',
  },
];

export default function BioInspiration() {
  return (
    <div className="space-y-10">
      <div className="space-y-2">
        <div className="flex flex-wrap items-center gap-2">
          <Chip tone="accent">Biological Inspiration</Chip>
          <Chip tone="muted">Condylura cristata</Chip>
        </div>
        <h1 className="text-[32px] leading-[40px] font-semibold text-text">Bio-Inspiration</h1>
        <p className="text-sm text-text-muted max-w-3xl">
          How the star-nosed mole’s tactile fovea informs Mole-Net’s sensor geometry, afferent
          representation, and neural classification pathway.
        </p>
      </div>

      <section aria-label="Biological principle and scope" className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <Card className="lg:col-span-7 space-y-3">
          <h2 className="text-xl font-semibold text-text">The Tactile Fovea Principle</h2>
          <p className="text-sm text-text-muted leading-relaxed">
            The star-nosed mole (<em className="text-text">Condylura cristata</em>) navigates and
            identifies objects in zero-light environments using 22 fleshy nasal appendages arranged
            in a symmetric fan. Rather than distributing mechanoreceptors uniformly, evolution
            concentrated receptor density and somatosensory cortical magnification on the central
            pair (Ray 11)—forming a high-acuity <strong className="text-text">tactile fovea</strong>{' '}
            analogous to the retinal fovea in primate vision.
          </p>
          <p className="text-sm text-text-muted leading-relaxed">
            Outer rays perform wide-field detection and orient the central fovea onto salient
            features. Mole-Net translates this spatial hierarchy into an 80-sensor robotic array:
            packing 20 taxels onto the two central rays (10 each) and 60 across the 20 outer rays (3 each).
          </p>
        </Card>

        <Card className="lg:col-span-5 border-l-4 border-l-accent space-y-3">
          <h2 className="text-lg font-semibold text-text">Robotic Scope Boundary</h2>
          <p className="text-sm text-text-muted leading-relaxed">
            We cannot control how a biological mole catches or wraps around prey—that depends on
            soft-tissue mechanics and animal behavior. Mole-Net does{' '}
            <strong className="text-text">not</strong> attempt to replicate biological catching.
          </p>
          <p className="text-sm text-text-muted leading-relaxed">
            Instead, we extract a single engineering principle:{' '}
            <strong className="text-text">how sensors should be arranged</strong> on a fixed
            robotic end-effector so that sparse, partial, off-center contact still discriminates
            object geometry.
          </p>
        </Card>
      </section>

      <TactileDemo />

      <section aria-label="Biological and robotic wrap workflows" className="space-y-4">
        <div className="space-y-1">
          <h2 className="text-xl font-semibold text-text">Biological vs. Robotic Wrap-Around Workflow</h2>
          <p className="text-sm text-text-muted">
            Interactive schematic comparing how biological tentacles and articulated robotic fingers
            conform to a Cube or Sphere without penetrating the object—and how only a subset of
            rays make contact at any step.
          </p>
        </div>
        <WrapSchematic />
      </section>

      <section aria-label="Biological to robotic pathway flowchart" className="space-y-4">
        <div className="space-y-1">
          <h2 className="text-xl font-semibold text-text">Exact Biological-to-Robotic Pathway</h2>
          <p className="text-sm text-text-muted">
            End-to-end signal flow from mechanical contact to object classification and sensor pruning.
          </p>
        </div>

        <Card className="overflow-x-auto">
          <svg
            viewBox="0 0 1120 240"
            role="img"
            aria-label="Five-stage biological to robotic signal pathway flowchart"
            className="w-full min-w-[840px] h-auto block"
          >
            {PATHWAY_STAGES.map((s, idx) => {
              const x = 10 + idx * 222;
              const boxW = 200;
              return (
                <g key={s.stage}>
                  {/* Biological node (top) */}
                  <rect
                    x={x}
                    y={14}
                    width={boxW}
                    height={76}
                    rx={8}
                    fill="var(--surface-2)"
                    stroke="var(--border)"
                    strokeWidth={1.2}
                  />
                  <text
                    x={x + 12}
                    y={34}
                    fill={`var(--${s.tone})`}
                    className="font-mono text-[11px] font-semibold"
                  >
                    {`BIO ${s.stage}`}
                  </text>
                  <text x={x + 12} y={54} fill="var(--text)" className="text-[12px] font-semibold">
                    {s.stage === '01' && 'Eimer’s Organ Deflection'}
                    {s.stage === '02' && 'Foveated Ray Topology'}
                    {s.stage === '03' && 'Trigeminal Afferent Firing'}
                    {s.stage === '04' && 'Brainstem → VPm → S1'}
                    {s.stage === '05' && 'Cortical Magnification'}
                  </text>
                  <text x={x + 12} y={73} fill="var(--text-muted)" className="text-[10px]">
                    {s.stage === '01' && '~25,000 mechanosensory domes'}
                    {s.stage === '02' && 'Ray 11 fovea + 20 outer rays'}
                    {s.stage === '03' && 'Merkel / corpuscle firing rate'}
                    {s.stage === '04' && 'Somatotopic cortical map'}
                    {s.stage === '05' && 'High-acuity foveal allocation'}
                  </text>

                  {/* Vertical mapping arrow (Bio -> Robotic) */}
                  <line
                    x1={x + boxW / 2}
                    y1={90}
                    x2={x + boxW / 2}
                    y2={136}
                    stroke={`var(--${s.tone})`}
                    strokeWidth={1.5}
                    strokeDasharray="3 3"
                  />
                  <polygon
                    points={`${x + boxW / 2 - 4},130 ${x + boxW / 2 + 4},130 ${x + boxW / 2},138`}
                    fill={`var(--${s.tone})`}
                  />

                  {/* Engineering node (bottom) */}
                  <rect
                    x={x}
                    y={140}
                    width={boxW}
                    height={80}
                    rx={8}
                    fill="var(--surface)"
                    stroke={`var(--${s.tone})`}
                    strokeWidth={1.5}
                  />
                  <text
                    x={x + 12}
                    y={160}
                    fill={`var(--${s.tone})`}
                    className="font-mono text-[11px] font-semibold"
                  >
                    {`MOLENET ${s.stage}`}
                  </text>
                  <text x={x + 12} y={180} fill="var(--text)" className="text-[12px] font-semibold">
                    {s.stage === '01' && 'PyBullet Ray-Cast Depth'}
                    {s.stage === '02' && '22 × 10 Foveated Grid'}
                    {s.stage === '03' && '2-Channel Tensor'}
                    {s.stage === '04' && '2D CNN Spatial Layers'}
                    {s.stage === '05' && 'ANOVA Pruning (80 → N)'}
                  </text>
                  <text x={x + 12} y={200} fill="var(--text-muted)" className="text-[10px]">
                    {s.stage === '01' && '1 − hit_dist / 2.5 cm'}
                    {s.stage === '02' && '2×10 central + 20×3 outer'}
                    {s.stage === '03' && 'ch0 pressure + ch1 mask'}
                    {s.stage === '04' && '3×3 Conv2d over ray rows'}
                    {s.stage === '05' && 'F-score within 5-pt tolerance'}
                  </text>

                  {/* Horizontal flow arrow to next stage */}
                  {idx < PATHWAY_STAGES.length - 1 && (
                    <g>
                      <line
                        x1={x + boxW}
                        y1={52}
                        x2={x + boxW + 22}
                        y2={52}
                        stroke="var(--border)"
                        strokeWidth={1.5}
                      />
                      <polygon
                        points={`${x + boxW + 16},48 ${x + boxW + 16},56 ${x + boxW + 22},52`}
                        fill="var(--text-muted)"
                      />
                      <line
                        x1={x + boxW}
                        y1={180}
                        x2={x + boxW + 22}
                        y2={180}
                        stroke="var(--accent)"
                        strokeWidth={1.5}
                      />
                      <polygon
                        points={`${x + boxW + 16},176 ${x + boxW + 16},184 ${x + boxW + 22},180`}
                        fill="var(--accent)"
                      />
                    </g>
                  )}
                </g>
              );
            })}
          </svg>
        </Card>

        <div className="grid grid-cols-1 md:grid-cols-5 gap-3">
          {PATHWAY_STAGES.map((s) => (
            <Card key={s.stage} className="space-y-2">
              <div className="font-mono text-xs text-accent">{`Stage ${s.stage}`}</div>
              <h3 className="text-sm font-semibold text-text">{s.engTitle}</h3>
              <p className="text-xs text-text-muted">{s.bioDetail}</p>
              <p className="text-xs text-text border-t border-border pt-2">{s.engDetail}</p>
            </Card>
          ))}
        </div>
      </section>

      <section aria-label="Biological to engineering mapping table" className="space-y-4">
        <h2 className="text-xl font-semibold text-text">Topological &amp; Parameter Mapping</h2>
        <Card>
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left border-collapse">
              <thead>
                <tr className="border-b border-border text-text-muted">
                  <th className="py-2 pr-4">Aspect</th>
                  <th className="py-2 pr-4">Biological System (Condylura cristata)</th>
                  <th className="py-2">Mole-Net Robotic Array</th>
                </tr>
              </thead>
              <tbody>
                {MAPPING_TABLE.map((row) => (
                  <tr key={row.feature} className="border-b border-border/60">
                    <td className="py-2.5 pr-4 font-medium text-text">{row.feature}</td>
                    <td className="py-2.5 pr-4 text-text-muted">{row.bio}</td>
                    <td className="py-2.5 font-mono text-xs text-text">{row.robotic}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      </section>
    </div>
  );
}

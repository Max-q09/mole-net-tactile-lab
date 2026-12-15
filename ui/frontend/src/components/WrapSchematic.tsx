import React, { useEffect, useMemo, useState } from 'react';
import { Pause, Play } from 'lucide-react';
import { useReducedMotion } from '../hooks/useReducedMotion';
import { Button } from './Button';
import { Card } from './Card';
import { Chip } from './Chip';
import { Segmented } from './Segmented';

export type WrapObject = 'cube' | 'sphere';
export type WrapStage = 0 | 1 | 2 | 3;

interface StageInfo {
  label: string;
  bioDesc: string;
  roboDesc: string;
  wrapFraction: number;
  activeRayCount: number;
}

const STAGES: StageInfo[] = [
  {
    label: '1 · Approach',
    bioDesc:
      'All 22 fleshy nasal rays fan outward ahead of the snout. Zero rays are in contact; outer rays sweep wide to locate the object.',
    roboDesc:
      'The robotic end-effector approaches along the z-axis with articulated fingers open. All 80 taxels are idle (zero contact).',
    wrapFraction: 0.0,
    activeRayCount: 0,
  },
  {
    label: '2 · Initial Contact',
    bioDesc:
      'Only the 2 central foveal rays (Ray 11 pair) make first contact, pressing Eimer’s organs against the nearest surface.',
    roboDesc:
      'Only the dense central fingers touch the surface. Peripheral fingers remain open, illustrating sparse initial sensing.',
    wrapFraction: 0.3,
    activeRayCount: 4,
  },
  {
    label: '3 · Partial Wrap',
    bioDesc:
      'About half the rays (~11 of 22) flex around one side of the object; rear and opposite outer rays remain uncontacted.',
    roboDesc:
      'Articulated phalanges conform to the reachable face or arc (~50% of fingers in contact) without penetrating the rigid boundary.',
    wrapFraction: 0.65,
    activeRayCount: 11,
  },
  {
    label: '4 · Full Wrap',
    bioDesc:
      'Front and lateral rays conform around the contour (~16 of 22 touching); rear rays stay clear behind the object.',
    roboDesc:
      'Multi-link fingers close to their mechanical stop around the object contour, maximizing contact area while avoiding self-collision.',
    wrapFraction: 1.0,
    activeRayCount: 16,
  },
];

// Clamp a 2D point strictly outside the object boundary + clearance so no tentacle/finger ever enters the object
function clampOutside(
  px: number,
  py: number,
  cx: number,
  cy: number,
  obj: WrapObject,
  size: number,
  clearance: number,
): { x: number; y: number; touching: boolean } {
  const dx = px - cx;
  const dy = py - cy;
  if (obj === 'sphere') {
    const rMin = size + clearance;
    const d = Math.hypot(dx, dy);
    if (d <= rMin + 1.5) {
      const safeD = Math.max(d, 0.001);
      const nx = cx + (dx / safeD) * rMin;
      const ny = cy + (dy / safeD) * rMin;
      return { x: nx, y: ny, touching: true };
    }
    return { x: px, y: py, touching: false };
  }

  // Cube (square cross-section of half-width `size`)
  const h = size + clearance;
  if (Math.abs(dx) <= h + 1.5 && Math.abs(dy) <= h + 1.5) {
    const penX = h - Math.abs(dx);
    const penY = h - Math.abs(dy);
    if (penX >= 0 && penY >= 0) {
      if (penX < penY) {
        return { x: cx + (dx >= 0 ? h : -h), y: py, touching: true };
      }
      return { x: px, y: cy + (dy >= 0 ? h : -h), touching: true };
    }
    return { x: px, y: py, touching: true };
  }
  return { x: px, y: py, touching: false };
}

interface FingerGeom {
  idx: number;
  isFoveal: boolean;
  inContact: boolean;
  points: { x: number; y: number }[];
  taxels: { x: number; y: number; hit: boolean }[];
}

function buildWrapGeometry(
  mode: 'bio' | 'robotic',
  obj: WrapObject,
  stage: WrapStage,
): FingerGeom[] {
  const cx = 180;
  const cy = 108;
  const objSize = obj === 'sphere' ? 38 : 34;
  const clearance = mode === 'bio' ? 3 : 4;
  const info = STAGES[stage];

  // Show 11 representative radial appendages across the fan (representing the 22-ray fan in 2D)
  // Center indices 4, 5, 6 represent the dense foveal region; outer indices are sparser.
  const nShown = 11;
  const fingers: FingerGeom[] = [];

  for (let i = 0; i < nShown; i++) {
    const norm = (i - (nShown - 1) / 2) / ((nShown - 1) / 2); // -1 .. +1
    const isFoveal = Math.abs(norm) <= 0.22;
    const baseAngle = Math.PI / 2 + norm * 1.15; // fan around bottom (+y) pointing up toward object
    const baseDist = 92;
    const bx = cx + baseDist * Math.cos(baseAngle);
    const by = cy + baseDist * Math.sin(baseAngle);

    // Determine whether this ray participates in contact at this stage
    const distFromCenter = Math.abs(i - (nShown - 1) / 2);
    // Partial wrap (stage 2) contacts one side + center; full wrap contacts most rays except extreme rear
    let canTouch = false;
    if (stage === 1) {
      canTouch = isFoveal;
    } else if (stage === 2) {
      canTouch = i >= 2 && i <= 7; // asymmetric partial arc
    } else if (stage === 3) {
      canTouch = distFromCenter <= 4; // 9 of 11 shown (~16-18 of 22), outermost rear stay clear
    }

    const nSegs = mode === 'bio' ? 8 : 3;
    const maxReach = mode === 'bio' ? 66 : 64;
    const targetWrap = canTouch ? info.wrapFraction : info.wrapFraction * 0.25;

    const pts: { x: number; y: number }[] = [{ x: bx, y: by }];
    let anyTouch = false;
    const taxels: { x: number; y: number; hit: boolean }[] = [];

    // Direction from base toward object center, bending around the tangent as wrap increases
    const toCenterAngle = Math.atan2(cy - by, cx - bx);
    const tangentSign = norm >= 0 ? -1 : 1;

    for (let s = 1; s <= nSegs; s++) {
      const frac = s / nSegs;
      const segLen = (maxReach / nSegs) * (0.45 + 0.55 * targetWrap + (stage === 0 ? 0.2 : 0));
      const bend = canTouch ? tangentSign * targetWrap * 0.55 * frac : -tangentSign * 0.2 * frac;
      const dir = toCenterAngle + bend;
      const prev = pts[pts.length - 1];
      const rawX = prev.x + segLen * Math.cos(dir);
      const rawY = prev.y + segLen * Math.sin(dir);

      // Check midpoint and endpoint against object boundary to guarantee zero penetration
      const mid = clampOutside((prev.x + rawX) / 2, (prev.y + rawY) / 2, cx, cy, obj, objSize, clearance);
      const end = clampOutside(rawX, rawY, cx, cy, obj, objSize, clearance);
      const fx = mid.touching ? (mid.x + end.x) / 2 : end.x;
      const fy = mid.touching ? (mid.y + end.y) / 2 : end.y;
      const finalPt = clampOutside(fx, fy, cx, cy, obj, objSize, clearance);

      if (finalPt.touching || mid.touching) anyTouch = true;
      pts.push({ x: finalPt.x, y: finalPt.y });

      if (isFoveal || s % 2 === 0 || mode === 'robotic') {
        taxels.push({ x: finalPt.x, y: finalPt.y, hit: canTouch && (finalPt.touching || mid.touching) });
      }
    }

    fingers.push({
      idx: i,
      isFoveal,
      inContact: canTouch && anyTouch,
      points: pts,
      taxels,
    });
  }

  return fingers;
}

function WorkflowPanel({
  title,
  subtitle,
  mode,
  obj,
  stage,
  description,
}: {
  title: string;
  subtitle: string;
  mode: 'bio' | 'robotic';
  obj: WrapObject;
  stage: WrapStage;
  description: string;
}) {
  const fingers = useMemo(() => buildWrapGeometry(mode, obj, stage), [mode, obj, stage]);
  const cx = 180;
  const cy = 108;
  const objSize = obj === 'sphere' ? 38 : 34;

  const touchingCount = fingers.filter((f) => f.inContact).length;

  return (
    <Card className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-base font-semibold text-text">{title}</h3>
          <p className="text-xs text-text-muted">{subtitle}</p>
        </div>
        <Chip tone={touchingCount > 0 ? 'accent' : 'muted'}>
          {touchingCount > 0 ? `${STAGES[stage].activeRayCount} of 22 rays sensing` : '0 of 22 rays in contact'}
        </Chip>
      </div>

      <svg
        viewBox="0 0 360 220"
        role="img"
        aria-label={`${title} wrapping around ${obj} at ${STAGES[stage].label}`}
        className="w-full h-auto rounded-sm bg-surface-2 border border-border block"
      >
        {/* Object */}
        {obj === 'sphere' ? (
          <circle
            cx={cx}
            cy={cy}
            r={objSize}
            fill="var(--surface)"
            stroke="var(--text-muted)"
            strokeWidth={1.8}
          />
        ) : (
          <rect
            x={cx - objSize}
            y={cy - objSize}
            width={objSize * 2}
            height={objSize * 2}
            rx={2}
            fill="var(--surface)"
            stroke="var(--text-muted)"
            strokeWidth={1.8}
          />
        )}
        <text
          x={cx}
          y={cy + 4}
          textAnchor="middle"
          fill="var(--text)"
          className="text-[11px] font-semibold uppercase tracking-wider"
        >
          {obj}
        </text>

        {/* Base hub / snout */}
        <path
          d={`M ${cx - 88} ${cy + 92} Q ${cx} ${cy + 114} ${cx + 88} ${cy + 92}`}
          fill="none"
          stroke="var(--border)"
          strokeWidth={2}
        />
        <text
          x={cx}
          y={cy + 108}
          textAnchor="middle"
          fill="var(--text-muted)"
          className="text-[10px] font-mono"
        >
          {mode === 'bio' ? 'Nasal base (22 rays)' : 'Robotic palm hub'}
        </text>

        {/* Tentacles / Robotic Fingers */}
        {fingers.map((f) => {
          const pathD = f.points
            .map((pt, idx) => `${idx === 0 ? 'M' : 'L'} ${pt.x.toFixed(1)} ${pt.y.toFixed(1)}`)
            .join(' ');
          const strokeColor = f.inContact
            ? 'var(--accent)'
            : f.isFoveal
              ? 'var(--series-2)'
              : 'var(--border)';
          const opacity = stage === 0 ? 0.85 : f.inContact ? 1 : 0.42;

          return (
            <g key={f.idx} opacity={opacity}>
              <path
                d={pathD}
                fill="none"
                stroke={strokeColor}
                strokeWidth={f.isFoveal ? 3 : 2}
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              {mode === 'robotic' &&
                f.points.slice(1, -1).map((pt, ji) => (
                  <circle
                    key={ji}
                    cx={pt.x}
                    cy={pt.y}
                    r={2.5}
                    fill="var(--surface)"
                    stroke={strokeColor}
                    strokeWidth={1.2}
                  />
                ))}
              {f.taxels.map((tx, ti) => (
                <circle
                  key={ti}
                  cx={tx.x}
                  cy={tx.y}
                  r={f.isFoveal ? 2.6 : 2.1}
                  fill={tx.hit ? 'var(--accent)' : 'var(--surface)'}
                  stroke={tx.hit ? 'var(--accent)' : 'var(--border)'}
                  strokeWidth={1}
                />
              ))}
            </g>
          );
        })}

        {/* Legend inside SVG */}
        <g transform="translate(10, 12)">
          <circle cx={6} cy={6} r={3} fill="var(--accent)" />
          <text x={14} y={9} fill="var(--text-muted)" className="text-[10px]">
            Contacting / sensing
          </text>
          <circle cx={6} cy={22} r={3} fill="var(--surface)" stroke="var(--border)" strokeWidth={1} />
          <text x={14} y={25} fill="var(--text-muted)" className="text-[10px]">
            Not in contact
          </text>
        </g>
      </svg>

      <p className="text-xs text-text-muted leading-relaxed">{description}</p>
    </Card>
  );
}

export function WrapSchematic() {
  const [obj, setObj] = useState<WrapObject>('cube');
  const [stage, setStage] = useState<WrapStage>(2);
  const [playing, setPlaying] = useState(false);
  const reduced = useReducedMotion();

  useEffect(() => {
    if (!playing) return;
    const delay = reduced ? 300 : 1200;
    const id = window.setTimeout(() => {
      setStage((prev) => ((prev + 1) % 4) as WrapStage);
    }, delay);
    return () => window.clearTimeout(id);
  }, [playing, stage, reduced]);

  const info = STAGES[stage];

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-3">
          <Segmented
            label="Target object"
            value={obj}
            onChange={(v) => setObj(v)}
            options={[
              { value: 'cube', label: 'Cube' },
              { value: 'sphere', label: 'Sphere' },
            ]}
          />
          <Segmented
            label="Wrap stage"
            value={String(stage)}
            onChange={(v) => {
              setPlaying(false);
              setStage(Number(v) as WrapStage);
            }}
            options={STAGES.map((s, idx) => ({
              value: String(idx),
              label: s.label,
            }))}
          />
        </div>
        <Button
          variant="secondary"
          onClick={() => setPlaying((p) => !p)}
          icon={playing ? <Pause className="w-4 h-4" strokeWidth={1.5} /> : <Play className="w-4 h-4" strokeWidth={1.5} />}
        >
          {playing ? 'Pause' : 'Play sequence'}
        </Button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <WorkflowPanel
          title="Biological Workflow (Star-Nosed Mole)"
          subtitle="Flexible nasal rays & central Ray 11 tactile fovea"
          mode="bio"
          obj={obj}
          stage={stage}
          description={info.bioDesc}
        />
        <WorkflowPanel
          title="Robotic Workflow (Mole-Inspired Hand)"
          subtitle="Articulated phalanges with foveated sensor placement"
          mode="robotic"
          obj={obj}
          stage={stage}
          description={info.roboDesc}
        />
      </div>
    </div>
  );
}

import { useCallback, useMemo } from 'react';
import { useSearchParams } from 'react-router-dom';
import type { LayoutName, MetaResponse } from '../lib/types';

export type LabParams = {
  obj: string;
  layout: LayoutName;
  contact: 100 | 50 | 20;
  arc: number | 'auto';
  yaw: number;
  pitch: number;
  roll: number;
  ox: number;
  oy: number;
  gap: number;
  scale: number;
  seed: number;
};

function clamp(v: number, lo: number, hi: number): number {
  return Math.min(hi, Math.max(lo, v));
}

export function getDefaultLabParams(meta: MetaResponse): LabParams {
  const defaultScale = meta.scale_variants.includes(1.0) ? 1.0 : meta.scale_variants[0];
  const gapMid = (meta.pose_limits.gap_cm[0] + meta.pose_limits.gap_cm[1]) / 2;
  return {
    obj: meta.classes[0],
    layout: 'mole',
    contact: 100,
    arc: 'auto',
    yaw: 0,
    pitch: 0,
    roll: 0,
    ox: 0,
    oy: 0,
    gap: Number(gapMid.toFixed(2)),
    scale: defaultScale,
    seed: 1,
  };
}

export function useLabParams(meta: MetaResponse | undefined) {
  const [searchParams, setSearchParams] = useSearchParams();

  const defaults = useMemo(() => (meta ? getDefaultLabParams(meta) : null), [meta]);

  const params: LabParams | null = useMemo(() => {
    if (!meta || !defaults) return null;

    const rawObj = searchParams.get('obj');
    const obj = rawObj && meta.classes.includes(rawObj) ? rawObj : defaults.obj;

    const rawLay = searchParams.get('layout') as LayoutName | null;
    const layout: LayoutName =
      rawLay && ['uniform', 'mole', 'pruned'].includes(rawLay) && meta.layouts[rawLay]?.available
        ? rawLay
        : defaults.layout;

    const rawContact = Number(searchParams.get('contact'));
    const contact: 100 | 50 | 20 =
      rawContact === 100 || rawContact === 50 || rawContact === 20 ? rawContact : defaults.contact;

    const nKeep = Math.round((contact / 100) * meta.n_rows);
    const maxArc = meta.n_rows - nKeep;
    const rawArc = searchParams.get('arc');
    let arc: number | 'auto' = 'auto';
    if (contact !== 100 && rawArc !== null && rawArc !== 'auto') {
      const parsed = Number(rawArc);
      if (Number.isInteger(parsed) && parsed >= 0 && parsed <= maxArc) {
        arc = parsed;
      }
    }

    const num = (key: string, def: number, lo: number, hi: number) => {
      const s = searchParams.get(key);
      if (s === null || s === '') return def;
      const v = Number(s);
      return Number.isFinite(v) ? clamp(v, lo, hi) : def;
    };

    const yaw = num('yaw', defaults.yaw, meta.pose_limits.yaw_deg[0], meta.pose_limits.yaw_deg[1]);
    const pitch = num('pitch', defaults.pitch, meta.pose_limits.pitch_deg[0], meta.pose_limits.pitch_deg[1]);
    const roll = num('roll', defaults.roll, meta.pose_limits.roll_deg[0], meta.pose_limits.roll_deg[1]);

    let ox = num('ox', defaults.ox, -meta.pose_limits.offset_max_cm, meta.pose_limits.offset_max_cm);
    let oy = num('oy', defaults.oy, -meta.pose_limits.offset_max_cm, meta.pose_limits.offset_max_cm);
    const hypot = Math.hypot(ox, oy);
    if (hypot > meta.pose_limits.offset_max_cm && hypot > 0) {
      const factor = meta.pose_limits.offset_max_cm / hypot;
      ox = Number((ox * factor).toFixed(2));
      oy = Number((oy * factor).toFixed(2));
    }

    const gap = num('gap', defaults.gap, meta.pose_limits.gap_cm[0], meta.pose_limits.gap_cm[1]);

    const rawScale = Number(searchParams.get('scale'));
    const scale = meta.scale_variants.some((s) => Math.abs(s - rawScale) < 1e-9) ? rawScale : defaults.scale;

    const rawSeed = Number(searchParams.get('seed'));
    const seed = Number.isInteger(rawSeed) && rawSeed >= 0 && rawSeed <= 2147483647 ? rawSeed : defaults.seed;

    return { obj, layout, contact, arc, yaw, pitch, roll, ox, oy, gap, scale, seed };
  }, [meta, defaults, searchParams]);

  const setParams = useCallback(
    (patch: Partial<LabParams>) => {
      if (!params) return;
      const next: LabParams = { ...params, ...patch };
      const sp = new URLSearchParams();
      sp.set('obj', next.obj);
      sp.set('layout', next.layout);
      sp.set('contact', String(next.contact));
      sp.set('arc', String(next.arc));
      sp.set('yaw', String(next.yaw));
      sp.set('pitch', String(next.pitch));
      sp.set('roll', String(next.roll));
      sp.set('ox', String(next.ox));
      sp.set('oy', String(next.oy));
      sp.set('gap', String(next.gap));
      sp.set('scale', String(next.scale));
      sp.set('seed', String(next.seed));
      setSearchParams(sp, { replace: true });
    },
    [params, setSearchParams],
  );

  const resetParams = useCallback(() => {
    if (!defaults) return;
    setParams(defaults);
  }, [defaults, setParams]);

  return { params, setParams, resetParams };
}

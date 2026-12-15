import type {
  ConfusionResponse,
  FinalComparisonResponse,
  LayoutsResponse,
  MetaResponse,
  PruningCurveResponse,
  PruningEvalResponse,
  SpeedResponse,
  SummaryResponse,
  Taxel,
  TouchResponse,
} from '../../lib/types';

export const mockTaxels = (count = 80): Taxel[] =>
  Array.from({ length: count }, (_, id) => {
    const row = Math.min(21, Math.floor(id / 4));
    const col = id % 4;
    const r = 0.3 + col * 0.3;
    const theta = -90 + (row - 10.5) * 13.5;
    const rad = (theta * Math.PI) / 180;
    return {
      id,
      row,
      col,
      r_cm: r,
      theta_deg: theta,
      x_cm: Number((r * Math.cos(rad)).toFixed(4)),
      y_cm: Number((r * Math.sin(rad)).toFixed(4)),
      in_pruned: id < 40,
      importance_f: 10 + id,
    };
  });

export const MOCK_META: MetaResponse = {
  classes: ['cube', 'sphere', 'cylinder', 'cone', 'mug', 'bottle', 'box', 'pyramid'],
  scale_variants: [0.9, 1.0, 1.1],
  contact_pcts: [100, 50, 20],
  n_rows: 22,
  n_cols: 10,
  reach_cm: 2.5,
  nose_radius_cm: 1.2,
  pose_limits: {
    yaw_deg: [0, 360],
    pitch_deg: [-60, 60],
    roll_deg: [-60, 60],
    offset_max_cm: 1.5,
    gap_cm: [0, 0.5],
  },
  layouts: {
    uniform: { label: 'Uniform', available: true, n_taxels: 80, model_tag: 'uniform_cnn', inference_only: false },
    mole: { label: 'Mole-style', available: true, n_taxels: 80, model_tag: 'mole_cnn', inference_only: false },
    pruned: { label: 'Pruned', available: true, n_taxels: 40, model_tag: 'mole_pruned_cnn', inference_only: false },
  },
  selected_n: 40,
  single_seed: true,
  limits: { max_models: 3 },
};

export const MOCK_LAYOUTS: LayoutsResponse = {
  uniform: { taxels: mockTaxels(80) },
  mole: { taxels: mockTaxels(80) },
  pruned: { taxels: mockTaxels(40) },
};

export const MOCK_SUMMARY: SummaryResponse = {
  final_tag: 'mole_pruned_40',
  selected_n: 40,
  acc_c100: 0.2333,
  acc_c50: 0.2333,
  acc_c20: 0.2069,
  p95_ms: 2.76,
  budget_ms: 100,
  pruned_model_trained: true,
};

export const MOCK_FINAL: FinalComparisonResponse = {
  rows: [
    { config: 'uniform_80', n_taxels: 80, contact_pct: 100, accuracy: 0.3208 },
    { config: 'uniform_80', n_taxels: 80, contact_pct: 50, accuracy: 0.2667 },
    { config: 'uniform_80', n_taxels: 80, contact_pct: 20, accuracy: 0.2472 },
    { config: 'uniform_80', n_taxels: 80, contact_pct: -1, accuracy: 0.2782 },
    { config: 'mole_80', n_taxels: 80, contact_pct: 100, accuracy: 0.2889 },
    { config: 'mole_80', n_taxels: 80, contact_pct: 50, accuracy: 0.2847 },
    { config: 'mole_80', n_taxels: 80, contact_pct: 20, accuracy: 0.2444 },
    { config: 'mole_80', n_taxels: 80, contact_pct: -1, accuracy: 0.2727 },
  ],
};

export const MOCK_CONFUSION: ConfusionResponse = {
  classes: MOCK_META.classes,
  matrix: Array.from({ length: 8 }, (_, r) =>
    Array.from({ length: 8 }, (_, c) => (r === c ? 50 : 5)),
  ),
};

export const MOCK_SPEED: SpeedResponse = {
  _meta: {
    platform: 'Windows',
    processor: 'x86_64',
    python: '3.13',
    torch: '2.12',
    threads: 1,
    budget_ms: 100,
    scope: 'excludes physics simulation',
  },
  uniform_80: {
    model_only: { mean_ms: 0.8, median_ms: 0.5, p95_ms: 2.5, p99_ms: 7.0, max_ms: 10.0 },
    end_to_end: { mean_ms: 3.1, median_ms: 2.4, p95_ms: 7.9, p99_ms: 13.4, max_ms: 33.1 },
    pass_under_budget: true,
  },
};

export const MOCK_CURVE: PruningCurveResponse = {
  rows: [
    { step: 0, n_taxels: 80, val_acc: 0.90, test_acc: 0.89, test_acc_c100: 0.92, test_acc_c50: 0.88, test_acc_c20: 0.85, reference_val_acc: 0.90, passed: true },
    { step: 1, n_taxels: 60, val_acc: 0.88, test_acc: 0.87, test_acc_c100: 0.90, test_acc_c50: 0.86, test_acc_c20: 0.83, reference_val_acc: 0.90, passed: true },
    { step: 2, n_taxels: 40, val_acc: 0.86, test_acc: 0.85, test_acc_c100: 0.88, test_acc_c50: 0.84, test_acc_c20: 0.81, reference_val_acc: 0.90, passed: true },
    { step: 3, n_taxels: 20, val_acc: 0.80, test_acc: 0.79, test_acc_c100: 0.82, test_acc_c50: 0.78, test_acc_c20: 0.75, reference_val_acc: 0.90, passed: false },
  ],
  selected_n: 40,
  tolerance_points: 5.0,
};

export const MOCK_EVAL: PruningEvalResponse = {
  n_taxels: 40,
  active_ids: Array.from({ length: 40 }, (_, i) => i),
  val_acc: 0.86,
  test_acc: 0.85,
  test_acc_c100: 0.88,
  test_acc_c50: 0.84,
  test_acc_c20: 0.81,
  reference_val_acc: 0.90,
  delta_pts: -4.0,
  within_tolerance: true,
};

export const MOCK_TOUCH: TouchResponse = {
  layout: 'mole',
  model_tag: 'mole_cnn',
  inference_only: false,
  n_taxels: 80,
  hit_count: 15,
  values: Array.from({ length: 22 }, (_, r) =>
    Array.from({ length: 10 }, (_, c) => (r === 10 && c < 5 ? 0.7 : 0)),
  ),
  arc: { start: 0, n_keep: 22 },
  no_contact: false,
  prediction: {
    class_name: 'mug',
    confidence: 0.93,
    probabilities: MOCK_META.classes.map((c, i) => ({
      class_name: c,
      p: c === 'mug' ? 0.93 : 0.01 + i * 0.001,
    })),
  },
  true_class: 'mug',
  correct: true,
  simulate_ms: 1.5,
  inference_ms: 0.8,
  pose_used: {
    scale: 1.0,
    yaw_deg: 10,
    pitch_deg: 5,
    roll_deg: -5,
    offset_x_cm: 0.1,
    offset_y_cm: -0.2,
    gap_cm: 0.2,
  },
};

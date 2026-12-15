export type LayoutName = 'uniform' | 'mole' | 'pruned';

export type Taxel = {
  id: number;
  row: number;
  col: number;
  r_cm: number;
  theta_deg: number;
  x_cm: number;
  y_cm: number;
  in_pruned?: boolean;
  importance_f?: number | null;
};

export type HealthResponse = {
  status: 'ok';
  simulator_ready: boolean;
  models: {
    uniform_cnn: boolean;
    mole_cnn: boolean;
    mole_pruned_cnn: boolean;
  };
  artefacts: {
    final_comparison: boolean;
    pruning_curve: boolean;
    speed: boolean;
    report: boolean;
  };
};

export type LayoutMeta = {
  label: string;
  available: boolean;
  n_taxels: number;
  model_tag: string | null;
  inference_only: boolean;
};

export type MetaResponse = {
  classes: string[];
  scale_variants: number[];
  contact_pcts: number[];
  n_rows: 22;
  n_cols: 10;
  reach_cm: number;
  nose_radius_cm: number;
  pose_limits: {
    yaw_deg: [number, number];
    pitch_deg: [number, number];
    roll_deg: [number, number];
    offset_max_cm: number;
    gap_cm: [number, number];
  };
  layouts: Record<LayoutName, LayoutMeta>;
  selected_n: number | null;
  single_seed: boolean;
  limits: { max_models: number };
};

export type LayoutsResponse = {
  uniform: { taxels: Taxel[] };
  mole: { taxels: Taxel[] };
  pruned: { taxels: Taxel[] } | null;
};

export type SummaryResponse = {
  final_tag: string;
  selected_n: number;
  acc_c100: number;
  acc_c50: number;
  acc_c20: number;
  p95_ms: number | null;
  budget_ms: number;
  pruned_model_trained: boolean;
};

export type FinalComparisonRow = {
  config: string;
  n_taxels: number;
  contact_pct: number;
  accuracy: number;
};

export type FinalComparisonResponse = {
  rows: FinalComparisonRow[];
};

export type ConfusionResponse = {
  classes: string[];
  matrix: number[][];
};

export type SpeedMetrics = {
  mean_ms: number;
  median_ms: number;
  p95_ms: number;
  p99_ms: number;
  max_ms: number;
};

export type SpeedConfigEntry = {
  model_only: SpeedMetrics;
  end_to_end: SpeedMetrics;
  pass_under_budget: boolean;
};

export type SpeedMeta = {
  platform: string;
  processor: string;
  python: string;
  torch: string;
  threads: number;
  budget_ms: number;
  scope: string;
};

export type SpeedResponse = {
  _meta: SpeedMeta;
  [config: string]: SpeedConfigEntry | SpeedMeta;
};

export type PruningCurveRow = {
  step: number;
  n_taxels: number;
  val_acc: number;
  test_acc: number;
  test_acc_c100: number;
  test_acc_c50: number;
  test_acc_c20: number;
  reference_val_acc: number;
  passed: boolean;
};

export type PruningCurveResponse = {
  rows: PruningCurveRow[];
  selected_n: number;
  tolerance_points: number;
};

export type PruningEvalResponse = {
  n_taxels: number;
  active_ids: number[];
  val_acc: number;
  test_acc: number;
  test_acc_c100: number;
  test_acc_c50: number;
  test_acc_c20: number;
  reference_val_acc: number;
  delta_pts: number;
  within_tolerance: boolean;
};

export type TouchRequest = {
  class_name: string;
  layout: LayoutName;
  contact_pct: 100 | 50 | 20;
  arc_start: number | null;
  seed: number;
  randomize: boolean;
  scale: number;
  yaw_deg: number;
  pitch_deg: number;
  roll_deg: number;
  offset_x_cm: number;
  offset_y_cm: number;
  gap_cm: number;
};

export type TouchResponse = {
  layout: LayoutName;
  model_tag: string;
  inference_only: boolean;
  n_taxels: number;
  hit_count: number;
  values: number[][];
  arc: { start: number; n_keep: number };
  no_contact: boolean;
  prediction: {
    class_name: string;
    confidence: number;
    probabilities: { class_name: string; p: number }[];
  } | null;
  true_class: string;
  correct: boolean | null;
  simulate_ms: number;
  inference_ms: number;
  pose_used: {
    scale: number;
    yaw_deg: number;
    pitch_deg: number;
    roll_deg: number;
    offset_x_cm: number;
    offset_y_cm: number;
    gap_cm: number;
  };
};

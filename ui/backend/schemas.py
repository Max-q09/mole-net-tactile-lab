from typing import Dict, List, Literal, Optional
from pydantic import BaseModel, ConfigDict

LayoutName = Literal["uniform", "mole", "pruned"]

class ApiError(Exception):
    def __init__(self, status_code: int, code: str, message: str):
        self.status_code = status_code
        self.code = code
        self.message = message
        super().__init__(message)

class ErrorDetail(BaseModel):
    code: str
    message: str

class ErrorResponse(BaseModel):
    error: ErrorDetail

class TaxelSchema(BaseModel):
    id: int
    row: int
    col: int
    r_cm: float
    theta_deg: float
    x_cm: float
    y_cm: float
    in_pruned: Optional[bool] = None
    importance_f: Optional[float] = None

class ModelsStatus(BaseModel):
    uniform_cnn: bool
    mole_cnn: bool
    mole_pruned_cnn: bool

class ArtefactsStatus(BaseModel):
    final_comparison: bool
    pruning_curve: bool
    speed: bool
    report: bool

class HealthResponse(BaseModel):
    status: Literal["ok"] = "ok"
    simulator_ready: bool
    models: ModelsStatus
    artefacts: ArtefactsStatus

class PoseLimits(BaseModel):
    yaw_deg: List[float]
    pitch_deg: List[float]
    roll_deg: List[float]
    offset_max_cm: float
    gap_cm: List[float]

class LayoutMeta(BaseModel):
    label: str
    available: bool
    n_taxels: int
    model_tag: Optional[str]
    inference_only: bool

class LimitsMeta(BaseModel):
    max_models: int

class MetaResponse(BaseModel):
    classes: List[str]
    scale_variants: List[float]
    contact_pcts: List[int]
    n_rows: int
    n_cols: int
    reach_cm: float
    nose_radius_cm: float
    pose_limits: PoseLimits
    layouts: Dict[LayoutName, LayoutMeta]
    selected_n: Optional[int]
    single_seed: bool
    limits: LimitsMeta

class LayoutTaxels(BaseModel):
    taxels: List[TaxelSchema]

class LayoutsResponse(BaseModel):
    uniform: LayoutTaxels
    mole: LayoutTaxels
    pruned: Optional[LayoutTaxels] = None

class SummaryResponse(BaseModel):
    final_tag: str
    selected_n: int
    acc_c100: float
    acc_c50: float
    acc_c20: float
    p95_ms: Optional[float]
    budget_ms: float
    pruned_model_trained: bool

class FinalComparisonRow(BaseModel):
    config: str
    n_taxels: int
    contact_pct: int
    accuracy: float

class FinalComparisonResponse(BaseModel):
    rows: List[FinalComparisonRow]

class ConfusionResponse(BaseModel):
    classes: List[str]
    matrix: List[List[int]]

class PruningCurveRow(BaseModel):
    step: int
    n_taxels: int
    val_acc: float
    test_acc: float
    test_acc_c100: float
    test_acc_c50: float
    test_acc_c20: float
    reference_val_acc: float
    passed: bool

class PruningCurveResponse(BaseModel):
    rows: List[PruningCurveRow]
    selected_n: int
    tolerance_points: float

class PruningEvalResponse(BaseModel):
    n_taxels: int
    active_ids: List[int]
    val_acc: float
    test_acc: float
    test_acc_c100: float
    test_acc_c50: float
    test_acc_c20: float
    reference_val_acc: float
    delta_pts: float
    within_tolerance: bool

class TouchRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")
    class_name: str
    layout: LayoutName
    contact_pct: Literal[100, 50, 20]
    arc_start: Optional[int] = None
    seed: int
    randomize: bool
    scale: float
    yaw_deg: float
    pitch_deg: float
    roll_deg: float
    offset_x_cm: float
    offset_y_cm: float
    gap_cm: float

class ArcInfo(BaseModel):
    start: int
    n_keep: int

class ClassProb(BaseModel):
    class_name: str
    p: float

class PredictionInfo(BaseModel):
    class_name: str
    confidence: float
    probabilities: List[ClassProb]

class PoseUsed(BaseModel):
    scale: float
    yaw_deg: float
    pitch_deg: float
    roll_deg: float
    offset_x_cm: float
    offset_y_cm: float
    gap_cm: float

class TouchResponse(BaseModel):
    layout: LayoutName
    model_tag: str
    inference_only: bool
    n_taxels: int
    hit_count: int
    values: List[List[float]]
    arc: ArcInfo
    no_contact: bool
    prediction: Optional[PredictionInfo] = None
    true_class: str
    correct: Optional[bool] = None
    simulate_ms: float
    inference_ms: float
    pose_used: PoseUsed

from fastapi import APIRouter, Request
from ui.backend.schemas import (
    ArtefactsStatus,
    HealthResponse,
    LayoutMeta,
    LayoutTaxels,
    LayoutsResponse,
    LimitsMeta,
    MetaResponse,
    ModelsStatus,
    PoseLimits,
    TaxelSchema,
)
from ui.backend.state import AppState

router = APIRouter()

def _state(req: Request) -> AppState:
    return req.app.state.molenet

@router.get("/health", response_model=HealthResponse)
def get_health(request: Request):
    st = _state(request)
    flags = st.artefact_flags()
    return HealthResponse(
        status="ok",
        simulator_ready=st.simulator_ready,
        models=ModelsStatus(
            uniform_cnn="uniform_cnn" in st.models,
            mole_cnn="mole_cnn" in st.models,
            mole_pruned_cnn="mole_pruned_cnn" in st.models,
        ),
        artefacts=ArtefactsStatus(**flags),
    )

@router.get("/meta", response_model=MetaResponse)
def get_meta(request: Request):
    st = _state(request)
    cfg = st.cfg
    if cfg.sim.orientation_mode == "tilted":
        p_lim = float(min(cfg.sim.max_tilt_deg, 90))
        r_lim = float(cfg.sim.max_tilt_deg)
    else:
        p_lim = 90.0
        r_lim = 180.0

    selected_n = int(st.selected["n_taxels"]) if st.selected is not None else None
    pruned_avail = st.pruned_layout is not None and ("mole_pruned_cnn" in st.models or "mole_cnn" in st.models)
    pruned_has_own = "mole_pruned_cnn" in st.models
    pruned_tag = "mole_pruned_cnn" if pruned_has_own else ("mole_cnn" if "mole_cnn" in st.models else None)

    layouts_meta = {
        "uniform": LayoutMeta(
            label="Uniform",
            available="uniform_cnn" in st.models,
            n_taxels=st.layouts["uniform"].n_taxels,
            model_tag="uniform_cnn" if "uniform_cnn" in st.models else None,
            inference_only=False,
        ),
        "mole": LayoutMeta(
            label="Mole-style",
            available="mole_cnn" in st.models,
            n_taxels=st.layouts["mole"].n_taxels,
            model_tag="mole_cnn" if "mole_cnn" in st.models else None,
            inference_only=False,
        ),
        "pruned": LayoutMeta(
            label="Pruned",
            available=pruned_avail,
            n_taxels=st.pruned_layout.n_taxels if st.pruned_layout is not None else (selected_n or st.layouts["mole"].n_taxels),
            model_tag=pruned_tag if pruned_avail else None,
            inference_only=bool(pruned_avail and not pruned_has_own),
        ),
    }

    return MetaResponse(
        classes=list(cfg.objects.classes),
        scale_variants=[float(s) for s in cfg.objects.scale_variants],
        contact_pcts=[int(round(f * 100)) for f in cfg.sim.contact_fractions],
        n_rows=int(cfg.array.n_rays),
        n_cols=int(cfg.array.n_cols),
        reach_cm=float(cfg.sim.reach_cm),
        nose_radius_cm=float(cfg.array.mole.central_r_cm[1]),
        pose_limits=PoseLimits(
            yaw_deg=[0.0, 360.0],
            pitch_deg=[-p_lim, p_lim],
            roll_deg=[-r_lim, r_lim],
            offset_max_cm=float(cfg.sim.lateral_offset_max_cm),
            gap_cm=[float(cfg.sim.gap_cm[0]), float(cfg.sim.gap_cm[1])],
        ),
        layouts=layouts_meta,
        selected_n=selected_n,
        single_seed=len(cfg.train.seeds) == 1,
        limits=LimitsMeta(max_models=int(cfg.train.max_models)),
    )

def _df_to_taxels(df, pruned_ids=None, importance_f=None):
    out = []
    for _, r in df.iterrows():
        tid = int(r["id"])
        imp = None
        if importance_f is not None and tid in importance_f.index:
            val = importance_f.loc[tid]
            imp = None if val is None else float(val)
        out.append(TaxelSchema(
            id=tid,
            row=int(r["row"]),
            col=int(r["col"]),
            r_cm=float(r["r_cm"]),
            theta_deg=float(r["theta_deg"]),
            x_cm=float(r["x_cm"]),
            y_cm=float(r["y_cm"]),
            in_pruned=(tid in pruned_ids) if pruned_ids is not None else None,
            importance_f=imp,
        ))
    return out

@router.get("/layouts", response_model=LayoutsResponse)
def get_layouts(request: Request):
    st = _state(request)
    pruned_ids = set(int(i) for i in st.pruned_layout.taxels["id"].tolist()) if st.pruned_layout is not None else None
    unif_taxels = _df_to_taxels(st.layouts["uniform"].taxels)
    mole_taxels = _df_to_taxels(st.layouts["mole"].taxels, pruned_ids=pruned_ids, importance_f=st.importance_f)
    pruned_obj = LayoutTaxels(taxels=_df_to_taxels(st.pruned_layout.taxels, pruned_ids=pruned_ids, importance_f=st.importance_f)) if st.pruned_layout is not None else None
    return LayoutsResponse(
        uniform=LayoutTaxels(taxels=unif_taxels),
        mole=LayoutTaxels(taxels=mole_taxels),
        pruned=pruned_obj,
    )

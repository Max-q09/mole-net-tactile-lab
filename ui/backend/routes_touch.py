import math
import time
import numpy as np
import torch
from fastapi import APIRouter, Request

from molenet.simulator import apply_arc, choose_arc_start
from molenet.utils import make_rng
from ui.backend.pose import build_pose, pose_to_display
from ui.backend.schemas import (
    ApiError,
    ArcInfo,
    ClassProb,
    PoseUsed,
    PredictionInfo,
    TouchRequest,
    TouchResponse,
)

router = APIRouter()

@router.post("/touch", response_model=TouchResponse)
def post_touch(req: TouchRequest, request: Request):
    st = request.app.state.molenet
    cfg = st.cfg

    if not st.simulator_ready or st.sim is None or st.executor is None:
        raise ApiError(503, "not_ready", "TouchSimulator is not ready; build meshes first")

    classes = list(cfg.objects.classes)
    if req.class_name not in classes:
        raise ApiError(400, "invalid_input", f"Unknown class_name {req.class_name!r}")

    if req.seed < 0 or req.seed > (2**31 - 1):
        raise ApiError(400, "invalid_input", f"seed must be in [0, 2^31-1], got {req.seed}")

    valid_pcts = [int(round(f * 100)) for f in cfg.sim.contact_fractions]
    if req.contact_pct not in valid_pcts:
        raise ApiError(400, "invalid_input", f"contact_pct must be one of {valid_pcts}")

    n_rows = int(cfg.array.n_rays)
    n_keep = int(round(req.contact_pct / 100.0 * n_rows))
    if req.contact_pct == 100:
        if req.arc_start not in (None, 0):
            raise ApiError(400, "invalid_input", "arc_start must be null or 0 when contact_pct == 100")
    elif req.arc_start is not None:
        if req.arc_start < 0 or req.arc_start > n_rows - n_keep:
            raise ApiError(400, "invalid_input", f"arc_start must be in [0, {n_rows - n_keep}]")

    # Resolve layout and model
    if req.layout == "pruned":
        if st.pruned_layout is None:
            raise ApiError(400, "invalid_input", "Pruned layout is unavailable")
        if "mole_pruned_cnn" in st.models:
            model_tag = "mole_pruned_cnn"
            inference_only = False
        elif "mole_cnn" in st.models:
            model_tag = "mole_cnn"
            inference_only = True
        else:
            raise ApiError(503, "not_ready", "Neither mole_pruned_cnn nor mole_cnn is loaded")
        active_layout = st.pruned_layout
    elif req.layout == "mole":
        if "mole_cnn" not in st.models:
            raise ApiError(503, "not_ready", "mole_cnn is not loaded")
        model_tag = "mole_cnn"
        inference_only = False
        active_layout = st.layouts["mole"]
    else:
        if "uniform_cnn" not in st.models:
            raise ApiError(503, "not_ready", "uniform_cnn is not loaded")
        model_tag = "uniform_cnn"
        inference_only = False
        active_layout = st.layouts["uniform"]

    if not req.randomize:
        if not any(abs(s - req.scale) < 1e-9 for s in cfg.objects.scale_variants):
            raise ApiError(400, "invalid_input", f"scale {req.scale} not in {list(cfg.objects.scale_variants)}")
        p_lim = float(min(cfg.sim.max_tilt_deg, 90)) if cfg.sim.orientation_mode == "tilted" else 90.0
        r_lim = float(cfg.sim.max_tilt_deg) if cfg.sim.orientation_mode == "tilted" else 180.0
        if not (0.0 <= req.yaw_deg <= 360.0):
            raise ApiError(400, "invalid_input", "yaw_deg must be in [0, 360]")
        if not (-p_lim <= req.pitch_deg <= p_lim):
            raise ApiError(400, "invalid_input", f"pitch_deg must be in [{-p_lim}, {p_lim}]")
        if not (-r_lim <= req.roll_deg <= r_lim):
            raise ApiError(400, "invalid_input", f"roll_deg must be in [{-r_lim}, {r_lim}]")
        if math.hypot(req.offset_x_cm, req.offset_y_cm) > float(cfg.sim.lateral_offset_max_cm) + 1e-6:
            raise ApiError(400, "invalid_input", f"offset hypot exceeds {cfg.sim.lateral_offset_max_cm} cm")
        gap_lo, gap_hi = float(cfg.sim.gap_cm[0]), float(cfg.sim.gap_cm[1])
        if not (gap_lo - 1e-6 <= req.gap_cm <= gap_hi + 1e-6):
            raise ApiError(400, "invalid_input", f"gap_cm must be in [{gap_lo}, {gap_hi}]")

    ci = classes.index(req.class_name)

    def _run_sim():
        t_sim0 = time.perf_counter()
        rng = make_rng(req.seed)
        if req.randomize:
            pose = None
            out = None
            for _ in range(cfg.sim.max_resample_attempts):
                cand_pose = st.sim.sample_pose(rng, ci)
                cand_out = st.sim.cast(ci, cand_pose, rng)
                if all(cand_out[nm][1].sum() >= cfg.sim.min_hit_taxels for nm in cand_out):
                    pose, out = cand_pose, cand_out
                    break
            if pose is None:
                pose, out = cand_pose, cand_out
        else:
            pose = build_pose(
                st.sim, ci, req.scale, req.yaw_deg, req.pitch_deg, req.roll_deg,
                req.offset_x_cm, req.offset_y_cm, req.gap_cm,
            )
            out = st.sim.cast(ci, pose, rng)
        sim_ms = (time.perf_counter() - t_sim0) * 1000.0
        return pose, out, sim_ms, rng

    pose, out, simulate_ms, rng = st.executor.submit(_run_sim).result()

    if req.layout == "pruned":
        grid = st.layouts["mole"].vector_to_grid(out["mole"][0]) * active_layout.mask
    else:
        grid = active_layout.vector_to_grid(out[req.layout][0])
    mask = active_layout.mask

    hit_rows = (grid > 0).any(axis=1)
    start = 0 if req.contact_pct == 100 else (
        req.arc_start if req.arc_start is not None
        else choose_arc_start(rng, {req.layout: hit_rows}, n_keep, n_rows)
    )
    grid_c = apply_arc(grid, start, n_keep)
    hit_count = int((grid_c > 0).sum())
    pose_used = PoseUsed(**pose_to_display(st.sim, pose))

    if hit_count == 0:
        return TouchResponse(
            layout=req.layout,
            model_tag=model_tag,
            inference_only=inference_only,
            n_taxels=active_layout.n_taxels,
            hit_count=0,
            values=[[float(x) for x in row] for row in grid_c.tolist()],
            arc=ArcInfo(start=int(start), n_keep=int(n_keep)),
            no_contact=True,
            prediction=None,
            true_class=req.class_name,
            correct=None,
            simulate_ms=float(simulate_ms),
            inference_ms=0.0,
            pose_used=pose_used,
        )

    model = st.models[model_tag]
    X = torch.from_numpy(np.stack([grid_c, mask.astype(np.float32)])[None].astype(np.float32))
    t_inf0 = time.perf_counter()
    with torch.no_grad():
        logits = model(X)
        probs = torch.softmax(logits, dim=1)[0].numpy()
        pred_idx = int(probs.argmax())
    inference_ms = (time.perf_counter() - t_inf0) * 1000.0

    prob_list = sorted(
        [ClassProb(class_name=classes[i], p=float(probs[i])) for i in range(len(classes))],
        key=lambda cp: cp.p,
        reverse=True,
    )
    pred_class = classes[pred_idx]

    return TouchResponse(
        layout=req.layout,
        model_tag=model_tag,
        inference_only=inference_only,
        n_taxels=active_layout.n_taxels,
        hit_count=hit_count,
        values=[[float(x) for x in row] for row in grid_c.tolist()],
        arc=ArcInfo(start=int(start), n_keep=int(n_keep)),
        no_contact=False,
        prediction=PredictionInfo(
            class_name=pred_class,
            confidence=float(probs[pred_idx]),
            probabilities=prob_list,
        ),
        true_class=req.class_name,
        correct=(pred_class == req.class_name),
        simulate_ms=float(simulate_ms),
        inference_ms=float(inference_ms),
        pose_used=pose_used,
    )

import os
import pandas as pd
from fastapi import APIRouter, Query, Request

from molenet.dataset import build_split_tensors
from molenet.train import evaluate
from molenet.utils import load_json
from ui.backend.schemas import (
    ApiError,
    PruningCurveResponse,
    PruningCurveRow,
    PruningEvalResponse,
)

router = APIRouter()

def _read_curve_df(cfg) -> pd.DataFrame:
    path = os.path.join(cfg.paths.pruning_dir, "pruning_curve.csv")
    if not os.path.exists(path):
        raise ApiError(503, "not_ready", "pruning_curve.csv not found; run python -m molenet.cli all")
    return pd.read_csv(path)

@router.get("/pruning/curve", response_model=PruningCurveResponse)
def get_pruning_curve(request: Request):
    st = request.app.state.molenet
    df = _read_curve_df(st.cfg)
    sel_path = os.path.join(st.cfg.paths.pruning_dir, "selected_mask.json")
    if not os.path.exists(sel_path):
        raise ApiError(503, "not_ready", "selected_mask.json not found; run python -m molenet.cli all")
    selected_n = int(load_json(sel_path)["n_taxels"])

    rows = [
        PruningCurveRow(
            step=int(r["step"]),
            n_taxels=int(r["n_taxels"]),
            val_acc=float(r["val_acc"]),
            test_acc=float(r["test_acc"]),
            test_acc_c100=float(r["test_acc_c100"]),
            test_acc_c50=float(r["test_acc_c50"]),
            test_acc_c20=float(r["test_acc_c20"]),
            reference_val_acc=float(r["reference_val_acc"]),
            passed=bool(r["passed"]),
        )
        for _, r in df.iterrows()
    ]
    return PruningCurveResponse(
        rows=rows,
        selected_n=selected_n,
        tolerance_points=float(st.cfg.pruning.tolerance_points),
    )

@router.get("/pruning/eval", response_model=PruningEvalResponse)
def get_pruning_eval(request: Request, n: int = Query(...)):
    if n < 10 or n > 80:
        raise ApiError(400, "invalid_input", f"n must be between 10 and 80, got {n}")
    st = request.app.state.molenet
    if n in st.pruning_eval_cache:
        return PruningEvalResponse(**st.pruning_eval_cache[n])

    if "mole_cnn" not in st.models or st.mole_values is None or st.splits is None or st.importance_f is None:
        raise ApiError(503, "not_ready", "mole_cnn model, dataset, or importance scores not ready")

    df_curve = _read_curve_df(st.cfg)
    ref = float(df_curve[df_curve["step"] == 0]["reference_val_acc"].iloc[0])

    mole = st.layouts["mole"]
    mole_model = st.models["mole_cnn"]
    n_classes = len(st.cfg.objects.classes)

    order = st.importance_f.sort_values(ascending=False, kind="mergesort").index.tolist()
    active = mole.with_active_ids(order[:n], f"mole_pruned_{n}")
    Xva, yva, cva = build_split_tensors(st.mole_values, st.mole_labels, st.splits["val"], active.mask)
    Xte, yte, cte = build_split_tensors(st.mole_values, st.mole_labels, st.splits["test"], active.mask)
    ev_va = evaluate(mole_model, Xva, yva, cva, n_classes)
    ev_te = evaluate(mole_model, Xte, yte, cte, n_classes)

    tol = float(st.cfg.pruning.tolerance_points)
    delta_pts = float((ev_va["acc_all"] - ref) * 100.0)
    within = bool(ev_va["acc_all"] >= ref - tol / 100.0)

    res = {
        "n_taxels": int(n),
        "active_ids": [int(i) for i in active.taxels["id"].tolist()],
        "val_acc": float(ev_va["acc_all"]),
        "test_acc": float(ev_te["acc_all"]),
        "test_acc_c100": float(ev_te["acc_c0"]),
        "test_acc_c50": float(ev_te["acc_c1"]),
        "test_acc_c20": float(ev_te["acc_c2"]),
        "reference_val_acc": ref,
        "delta_pts": delta_pts,
        "within_tolerance": within,
    }
    st.pruning_eval_cache[n] = res
    return PruningEvalResponse(**res)

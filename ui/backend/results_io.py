import os
import numpy as np
import pandas as pd
from molenet.utils import load_json
from ui.backend.schemas import ApiError

def read_final_comparison(cfg) -> pd.DataFrame:
    path = os.path.join(cfg.paths.results_dir, "final_comparison.csv")
    if not os.path.exists(path):
        raise ApiError(503, "not_ready", "final_comparison.csv not found; run python -m molenet.cli all")
    return pd.read_csv(path)

def read_speed(cfg) -> dict:
    path = os.path.join(cfg.paths.results_dir, "speed.json")
    if not os.path.exists(path):
        raise ApiError(503, "not_ready", "speed.json not found; run python -m molenet.cli all")
    return load_json(path)

def read_confusion(cfg, layout: str) -> list[list[int]]:
    if layout not in ("uniform", "mole"):
        raise ApiError(400, "invalid_input", f"Invalid confusion layout {layout!r}; expected 'uniform' or 'mole'")
    path = os.path.join(cfg.paths.results_dir, f"confusion_{layout}_cnn.npy")
    if not os.path.exists(path):
        raise ApiError(503, "not_ready", f"confusion_{layout}_cnn.npy not found; run python -m molenet.cli all")
    arr = np.load(path)
    return [[int(x) for x in row] for row in arr.tolist()]

def read_report(cfg) -> str:
    path = os.path.join(cfg.paths.results_dir, "REPORT.md")
    if not os.path.exists(path):
        raise ApiError(404, "not_found", "REPORT.md not found")
    with open(path, "r", encoding="utf-8") as f:
        return f.read()

def build_summary(st) -> dict:
    cfg = st.cfg
    df = read_final_comparison(cfg)
    selected_n = int(st.selected["n_taxels"]) if st.selected is not None else int(cfg.array.uniform.total_taxels)
    pruned_trained = "mole_pruned_cnn" in st.models and selected_n < int(cfg.array.uniform.total_taxels)
    final_tag = f"mole_pruned_{selected_n}" if pruned_trained else "mole_80"
    if final_tag not in set(df["config"].tolist()):
        final_tag = "mole_80"

    sub = df[df["config"] == final_tag]
    acc_c100 = float(sub[sub["contact_pct"] == 100]["accuracy"].iloc[0])
    acc_c50 = float(sub[sub["contact_pct"] == 50]["accuracy"].iloc[0])
    acc_c20 = float(sub[sub["contact_pct"] == 20]["accuracy"].iloc[0])

    p95_ms = None
    speed_path = os.path.join(cfg.paths.results_dir, "speed.json")
    if os.path.exists(speed_path):
        sp = load_json(speed_path)
        if final_tag in sp:
            p95_ms = float(sp[final_tag]["end_to_end"]["p95_ms"])

    return {
        "final_tag": final_tag,
        "selected_n": selected_n,
        "acc_c100": acc_c100,
        "acc_c50": acc_c50,
        "acc_c20": acc_c20,
        "p95_ms": p95_ms,
        "budget_ms": float(cfg.speed.budget_ms),
        "pruned_model_trained": pruned_trained,
    }

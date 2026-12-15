import os
import numpy as np
import pandas as pd
from sklearn.feature_selection import f_classif      # API: f_classif(X, y) -> (F, p)
from molenet.utils import ensure_dir, save_json, load_json
from molenet.geometry import Layout
from molenet.dataset import load_layout_data, load_splits, build_split_tensors
from molenet.train import evaluate

def rank_anova(layout_active, values, labels, train_idx):
    """layout_active: Layout (current active taxels).
       values: [N,3,22,10] raw touch maps of the MOLE dataset; labels: [N].
       Uses ALL 3 contact variants of the train touches.
       Returns pandas Series: index = taxel id, value = F score (higher = more useful)."""
    sel = values[train_idx]                                    # [n,3,22,10]
    n, V, R_, C_ = sel.shape
    flat = sel.reshape(n * V, R_, C_)
    rows, cols = layout_active.taxels.row.values, layout_active.taxels.col.values
    X = flat[:, rows, cols].astype(np.float64)                 # [n*V, n_active] (float64 avoids f_classif cancellation)
    y = np.repeat(labels[train_idx], V)
    F, _ = f_classif(X, y)
    F = np.nan_to_num(F, nan=0.0, posinf=0.0, neginf=0.0)      # constant taxels -> 0
    return pd.Series(F, index=layout_active.taxels.id.values)

def run_pruning_eval(cfg, mole_layout, mole_model):
    """Uses the already-trained mole_cnn. NO training happens here."""
    ensure_dir(cfg.paths.pruning_dir)
    values, _, labels = load_layout_data(cfg, "mole")
    sp = load_splits(cfg); n_classes = len(cfg.objects.classes)
    # 1) rank ONCE with ANOVA on the full mole layout (train split, all 3 contact variants)
    scores = rank_anova(mole_layout, values, labels, sp["train"])           # file 06 §3.1, unchanged
    order = scores.sort_values(ascending=False, kind="mergesort").index.tolist()   # best first; stable ties by id order
    imp_df = mole_layout.taxels[["id", "row", "col", "r_cm", "x_cm", "y_cm"]].copy()
    imp_df["F"] = imp_df["id"].map(scores).values
    imp_df.to_csv(os.path.join(cfg.paths.pruning_dir, "taxel_importance_anova.csv"), index=False)

    curve, selected, ref_val = [], None, None
    for step, target in enumerate(cfg.pruning.schedule):
        active = mole_layout.with_active_ids(order[:target], name=f"mole_pruned_{target}")
        assert active.n_taxels == target
        Xva, yva, cva = build_split_tensors(values, labels, sp["val"],  active.mask)
        Xte, yte, cte = build_split_tensors(values, labels, sp["test"], active.mask)
        ev_va = evaluate(mole_model, Xva, yva, cva, n_classes)
        ev_te = evaluate(mole_model, Xte, yte, cte, n_classes)
        if step == 0: ref_val = ev_va["acc_all"]
        passed = bool(ev_va["acc_all"] >= ref_val - cfg.pruning.tolerance_points / 100.0)
        curve.append(dict(step=step, n_taxels=target, val_acc=ev_va["acc_all"], test_acc=ev_te["acc_all"],
                          test_acc_c100=ev_te["acc_c0"], test_acc_c50=ev_te["acc_c1"], test_acc_c20=ev_te["acc_c2"],
                          reference_val_acc=ref_val, passed=passed, method="anova_inference_only"))
        save_json(dict(n_taxels=target, active_ids=active.taxels.id.tolist()),
                  os.path.join(cfg.paths.pruning_dir, f"mask_{target}.json"))
        if step == 0 or passed: selected = dict(n_taxels=target, active_ids=active.taxels.id.tolist())
        else: break                                   # first failing step is recorded, then stop
    pd.DataFrame(curve).to_csv(os.path.join(cfg.paths.pruning_dir, "pruning_curve.csv"), index=False)
    save_json(selected, os.path.join(cfg.paths.pruning_dir, "selected_mask.json"))
    return curve, selected

def load_selected_layout(cfg, mole_layout) -> Layout:
    sel = load_json(os.path.join(cfg.paths.pruning_dir, "selected_mask.json"))
    return mole_layout.with_active_ids(sel["active_ids"], name=f"mole_pruned_{sel['n_taxels']}")

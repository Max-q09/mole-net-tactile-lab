import os
import numpy as np
import pandas as pd
import molenet.pruning as pruning_mod
import molenet.train as train_mod
from molenet.config import load_config
from molenet.geometry import build_layouts
from molenet.dataset import build_split_tensors
from molenet.models import build_model
from molenet.pruning import rank_anova, run_pruning_eval, load_selected_layout
from molenet.utils import save_json, load_json, ensure_dir

CONFIG_PATH = os.path.join(os.path.dirname(__file__), "..", "config.yaml")

def test_pruning_invariants(tmp_path, monkeypatch):
    cfg = load_config(CONFIG_PATH, smoke=True)
    cfg.paths.data_dir = str(tmp_path / "touch")
    cfg.paths.pruning_dir = str(tmp_path / "pruning")
    cfg.paths.models_dir = str(tmp_path / "models")
    ensure_dir(cfg.paths.data_dir)
    ensure_dir(cfg.paths.pruning_dir)
    ensure_dir(cfg.paths.models_dir)

    layouts = build_layouts(cfg)
    mole = layouts["mole"]
    n_classes = len(cfg.objects.classes)

    # Create synthetic mole.npz and splits.json where taxel id=7 perfectly separates classes
    N_per = 10
    N = n_classes * N_per
    values = np.zeros((N, 3, 22, 10), dtype=np.float32)
    labels = np.repeat(np.arange(n_classes, dtype=np.int16), N_per)
    sep_taxel = mole.taxels.iloc[7]
    r_sep, c_sep = int(sep_taxel.row), int(sep_taxel.col)
    rng = np.random.default_rng(42)
    for i in range(N):
        values[i, :, r_sep, c_sep] = float(labels[i] + 1) / float(n_classes + 1) + rng.normal(0.0, 1e-4, size=3)
    for _, row in mole.taxels.iterrows():
        rr, cc = int(row.row), int(row.col)
        if (rr, cc) != (r_sep, c_sep):
            values[:, :, rr, cc] = rng.uniform(0.0, 0.01, size=(N, 3)).astype(np.float32)

    np.savez_compressed(
        os.path.join(cfg.paths.data_dir, "mole.npz"),
        values=values,
        mask=mole.mask,
        labels=labels,
    )
    train_idx = [i for i in range(N) if (i % N_per) < 7]
    val_idx = [i for i in range(N) if 7 <= (i % N_per) < 9]
    test_idx = [i for i in range(N) if (i % N_per) >= 9]
    save_json(dict(train=train_idx, val=val_idx, test=test_idx), os.path.join(cfg.paths.data_dir, "splits.json"))

    # rank_anova returns sep_taxel as top-ranked
    scores = rank_anova(mole, values, labels, train_idx)
    assert int(scores.idxmax()) == int(sep_taxel.id)

    # build_split_tensors with a pruned mask zeros out removed positions in ch0 and ch1
    keep_60 = list(range(20, 80))
    pruned_60 = mole.with_active_ids(keep_60, "mole_pruned_60")
    X_p, _, _ = build_split_tensors(values, labels, train_idx, pruned_60.mask)
    removed_rows = mole.taxels.iloc[:20].row.values
    removed_cols = mole.taxels.iloc[:20].col.values
    assert (X_p[:, 0, removed_rows, removed_cols] == 0.0).all()
    assert (X_p[:, 1, removed_rows, removed_cols] == 0.0).all()

    # Verify NO call to train_model happens inside run_pruning_eval
    def forbid_train(*args, **kwargs):
        raise AssertionError("train_model must NOT be called inside run_pruning_eval")
    monkeypatch.setattr(train_mod, "train_model", forbid_train)

    scripted_accs = [0.90, 0.88, 0.86, 0.80]
    call_counter = {"step": 0}

    def stub_evaluate(model, X, y, contact, n_cls):
        idx = call_counter["step"] // 2
        acc = scripted_accs[idx]
        call_counter["step"] += 1
        return dict(
            acc_all=acc,
            acc_c0=acc,
            acc_c1=acc,
            acc_c2=acc,
            confusion=np.eye(n_cls, dtype=int),
        )

    monkeypatch.setattr(pruning_mod, "evaluate", stub_evaluate)

    dummy_model = build_model("cnn", cfg)
    curve, selected = run_pruning_eval(cfg, mole, dummy_model)

    assert [r["n_taxels"] for r in curve] == [80, 60, 40, 20]
    assert [r["passed"] for r in curve] == [True, True, True, False]

    prev_ids = set(load_json(os.path.join(cfg.paths.pruning_dir, "mask_80.json"))["active_ids"])
    for count in (60, 40, 20):
        cur_ids = set(load_json(os.path.join(cfg.paths.pruning_dir, f"mask_{count}.json"))["active_ids"])
        assert len(cur_ids) == count
        assert cur_ids < prev_ids
        prev_ids = cur_ids

    df_curve = pd.read_csv(os.path.join(cfg.paths.pruning_dir, "pruning_curve.csv"))
    assert len(df_curve) == 4
    assert not bool(df_curve.iloc[-1]["passed"])
    assert bool(df_curve.iloc[-2]["passed"])

    sel_json = load_json(os.path.join(cfg.paths.pruning_dir, "selected_mask.json"))
    assert sel_json["n_taxels"] == 40
    assert selected["n_taxels"] == 40
    sel_layout = load_selected_layout(cfg, mole)
    assert sel_layout.n_taxels == 40
    assert sel_layout.name == "mole_pruned_40"

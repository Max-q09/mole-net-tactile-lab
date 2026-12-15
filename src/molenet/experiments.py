import os
import numpy as np
import pandas as pd
from molenet.utils import ensure_dir, save_json, load_json
from molenet.dataset import load_layout_data, load_splits, build_split_tensors
from molenet.train import train_model, evaluate

def result_rows(tag, n_taxels, ev, cfg):
    rows = [dict(config=tag, n_taxels=n_taxels, contact_pct=int(f*100), accuracy=ev[f"acc_c{v}"])
            for v, f in enumerate(cfg.sim.contact_fractions)]
    rows.append(dict(config=tag, n_taxels=n_taxels, contact_pct=-1, accuracy=ev["acc_all"]))   # -1 = pooled
    return rows

def run_main_experiment(cfg, layouts):
    """Trains uniform_cnn and mole_cnn (2 of the 3 allowed models). Returns models."""
    ensure_dir(cfg.paths.results_dir)
    ensure_dir(cfg.paths.models_dir)
    sp = load_splits(cfg); n_classes = len(cfg.objects.classes); rows, models = [], {}
    assert layouts["mole"].n_taxels == layouts["uniform"].n_taxels          # fairness; print both
    print(f"Fairness check: mole taxels = {layouts['mole'].n_taxels}, uniform taxels = {layouts['uniform'].n_taxels}")

    stats = {}
    for name in ["uniform", "mole"]:
        values, mask, labels = load_layout_data(cfg, name)
        Xtr, ytr, _   = build_split_tensors(values, labels, sp["train"], mask)
        Xva, yva, _   = build_split_tensors(values, labels, sp["val"],   mask)
        Xte, yte, cte = build_split_tensors(values, labels, sp["test"],  mask)
        tag = f"{name}_cnn"
        model, info = train_model(tag, Xtr, ytr, Xva, yva, cfg, cfg.train.seeds[0], taxel_dropout=True)
        stats[tag] = dict(minutes=info["minutes"], epochs=info["epochs"], best_val_acc=info["best_val_acc"])
        ev = evaluate(model, Xte, yte, cte, n_classes); models[name] = model
        np.save(f"{cfg.paths.results_dir}/confusion_{name}_cnn.npy", ev["confusion"])
        rows += result_rows(f"{name}_80", int(mask.sum()), ev, cfg)
    pd.DataFrame(rows).to_csv(f"{cfg.paths.results_dir}/layout_comparison.csv", index=False)
    save_json(stats, os.path.join(cfg.paths.results_dir, "training_stats.json"))
    return models

def run_pruned_model(cfg, mole_layout, selected):
    """Trains mole_pruned_cnn (3rd and last model). Skipped when selected N == 80."""
    ensure_dir(cfg.paths.results_dir)
    lc_path = os.path.join(cfg.paths.results_dir, "layout_comparison.csv")
    fc_path = os.path.join(cfg.paths.results_dir, "final_comparison.csv")
    df_lc = pd.read_csv(lc_path)

    if selected["n_taxels"] == cfg.array.uniform.total_taxels:
        df_lc.to_csv(fc_path, index=False)
        return None

    layout = mole_layout.with_active_ids(selected["active_ids"], name=f"mole_pruned_{selected['n_taxels']}")
    values, _, labels = load_layout_data(cfg, "mole"); sp = load_splits(cfg)
    Xtr, ytr, _   = build_split_tensors(values, labels, sp["train"], layout.mask)
    Xva, yva, _   = build_split_tensors(values, labels, sp["val"],   layout.mask)
    Xte, yte, cte = build_split_tensors(values, labels, sp["test"],  layout.mask)
    model, info = train_model("mole_pruned_cnn", Xtr, ytr, Xva, yva, cfg, cfg.train.seeds[0], taxel_dropout=False)
    ev = evaluate(model, Xte, yte, cte, len(cfg.objects.classes))

    stats_path = os.path.join(cfg.paths.results_dir, "training_stats.json")
    stats = load_json(stats_path) if os.path.exists(stats_path) else {}
    stats["mole_pruned_cnn"] = dict(minutes=info["minutes"], epochs=info["epochs"], best_val_acc=info["best_val_acc"])
    save_json(stats, stats_path)

    pruned_rows = result_rows(layout.name, layout.n_taxels, ev, cfg)
    df_fc = pd.concat([df_lc, pd.DataFrame(pruned_rows)], ignore_index=True)
    df_fc.to_csv(fc_path, index=False)
    return layout, model, ev

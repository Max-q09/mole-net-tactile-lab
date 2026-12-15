import os
import platform
import numpy as np
import pandas as pd
import scipy
import sklearn
import torch
import trimesh
from molenet.utils import load_json, ensure_dir
from molenet.dataset import load_layout_data, load_splits
from molenet.meshes import MUG_CAVITY_MISSING

VERBATIM_LIMITATION_TEXT = (
    "The simulator treats objects and rays as rigid, so it cannot capture real soft bending. "
    "Results show the layout idea works, not that a physical sensor would match exactly. "
    "Accuracy targets in this project are starting guesses and should be adjusted after the first run."
)

def _top_confused_pairs(cm, classes, k=3):
    off = cm.copy().astype(int)
    np.fill_diagonal(off, -1)
    flat_idx = np.argsort(off.ravel())[::-1]
    pairs = []
    for idx in flat_idx:
        r, c = divmod(int(idx), len(classes))
        if r == c or off[r, c] <= 0:
            continue
        pairs.append((classes[r], classes[c], int(off[r, c])))
        if len(pairs) >= k:
            break
    while len(pairs) < k:
        pairs.append(("none", "none", 0))
    return pairs

def check_sanity_warnings(cfg):
    """Spec 08 §4: Full-run sanity checks (warnings, not failures)."""
    warnings = []
    n_classes = len(cfg.objects.classes)
    chance = 1.0 / n_classes

    df_lc = pd.read_csv(os.path.join(cfg.paths.results_dir, "layout_comparison.csv"))
    mole_cnn_100 = float(df_lc[(df_lc.config == "mole_80") & (df_lc.contact_pct == 100)]["accuracy"].iloc[0])
    if mole_cnn_100 < 2.0 * chance:
        w = f"WARNING: CNN accuracy at 100% contact on full mole layout ({mole_cnn_100:.4f}) < 2 * chance ({2.0*chance:.4f})"
        print(w)
        warnings.append(w)

    for layout_name in ["uniform", "mole"]:
        cm = np.load(os.path.join(cfg.paths.results_dir, f"confusion_{layout_name}_cnn.npy"))
        pred_counts = cm.sum(axis=0)
        zero_classes = [cfg.objects.classes[i] for i, cnt in enumerate(pred_counts) if cnt == 0]
        if zero_classes:
            w = f"WARNING: {layout_name} CNN has zero predictions on test set for classes: {zero_classes}"
            print(w)
            warnings.append(w)

    _, _, labels_u = load_layout_data(cfg, "uniform")
    _, _, labels_m = load_layout_data(cfg, "mole")
    counts_u = [int((labels_u == i).sum()) for i in range(n_classes)]
    counts_m = [int((labels_m == i).sum()) for i in range(n_classes)]
    if counts_u != counts_m:
        w = f"WARNING: uniform and mole datasets have different class counts ({counts_u} vs {counts_m})"
        print(w)
        warnings.append(w)

    sp = load_json(os.path.join(cfg.paths.results_dir, "speed.json"))
    for tag, res in sp.items():
        if tag == "_meta":
            continue
        p95 = float(res["end_to_end"]["p95_ms"])
        if p95 > cfg.speed.budget_ms:
            w = f"WARNING: speed measurement p95 for {tag} ({p95:.3f} ms) > budget_ms ({cfg.speed.budget_ms} ms)"
            print(w)
            warnings.append(w)

    return warnings

def generate_report(cfg, layouts):
    ensure_dir(cfg.paths.results_dir)
    warnings = check_sanity_warnings(cfg)

    df_lc = pd.read_csv(os.path.join(cfg.paths.results_dir, "layout_comparison.csv"))
    df_fc = pd.read_csv(os.path.join(cfg.paths.results_dir, "final_comparison.csv"))
    df_pr = pd.read_csv(os.path.join(cfg.paths.pruning_dir, "pruning_curve.csv"))
    sel = load_json(os.path.join(cfg.paths.pruning_dir, "selected_mask.json"))
    sp = load_json(os.path.join(cfg.paths.results_dir, "speed.json"))
    splits = load_splits(cfg)
    stats_path = os.path.join(cfg.paths.results_dir, "training_stats.json")
    t_stats = load_json(stats_path) if os.path.exists(stats_path) else {}

    sel_n = int(sel["n_taxels"])
    mole_cnn_100 = float(df_lc[(df_lc.config == "mole_80") & (df_lc.contact_pct == 100)]["accuracy"].iloc[0])
    max_p95 = max(float(v["end_to_end"]["p95_ms"]) for k, v in sp.items() if k != "_meta")

    target_rows = [
        dict(
            target=f"cnn_full_mole_acc_c100_min (>= {cfg.targets.cnn_full_mole_acc_c100_min})",
            value=f"{mole_cnn_100:.4f}",
            **{"met?": "Yes" if mole_cnn_100 >= cfg.targets.cnn_full_mole_acc_c100_min else "No (missed soft target)"},
        ),
        dict(
            target=f"latency_p95_ms_max (<= {cfg.targets.latency_p95_ms_max} ms)",
            value=f"{max_p95:.3f} ms",
            **{"met?": "Yes" if max_p95 <= cfg.targets.latency_p95_ms_max else "No (missed soft target)"},
        ),
    ]
    df_targets = pd.DataFrame(target_rows)

    # Exp 1-2 table (single seed, no confidence interval)
    df_lc_disp = df_lc.copy()
    df_lc_disp["contact_label"] = df_lc_disp["contact_pct"].apply(lambda c: "Pooled (all)" if c == -1 else f"{int(c)}%")
    df_lc_disp["accuracy"] = df_lc_disp["accuracy"].map(lambda a: f"{a:.4f}")
    exp12_table = df_lc_disp[["config", "n_taxels", "contact_label", "accuracy"]]

    factual_lines = []
    for c_pct in [100, 50, 20]:
        u_acc = float(df_lc[(df_lc.config == "uniform_80") & (df_lc.contact_pct == c_pct)]["accuracy"].iloc[0])
        m_acc = float(df_lc[(df_lc.config == "mole_80") & (df_lc.contact_pct == c_pct)]["accuracy"].iloc[0])
        if m_acc > u_acc:
            higher = f"mole_80 ({m_acc:.4f}) is higher than uniform_80 ({u_acc:.4f})"
        elif u_acc > m_acc:
            higher = f"uniform_80 ({u_acc:.4f}) is higher than mole_80 ({m_acc:.4f})"
        else:
            higher = f"mole_80 ({m_acc:.4f}) and uniform_80 ({u_acc:.4f}) are tied"
        factual_lines.append(f"- At {c_pct}% contact (CNN): {higher}.")

    # Exp 4 speed table
    speed_rows = []
    for tag, res in sp.items():
        if tag == "_meta":
            continue
        e2e = res["end_to_end"]
        mo = res["model_only"]
        speed_rows.append(dict(
            config=tag,
            model_only_p95_ms=f"{mo['p95_ms']:.3f}",
            end_to_end_mean_ms=f"{e2e['mean_ms']:.3f}",
            end_to_end_median_ms=f"{e2e['median_ms']:.3f}",
            end_to_end_p95_ms=f"{e2e['p95_ms']:.3f}",
            end_to_end_p99_ms=f"{e2e['p99_ms']:.3f}",
            end_to_end_max_ms=f"{e2e['max_ms']:.3f}",
            pass_under_budget="PASS" if res["pass_under_budget"] else "FAIL",
        ))
    df_speed = pd.DataFrame(speed_rows)

    # Exp 5 final comparison table
    df_fc_disp = df_fc.copy()
    df_fc_disp["contact_label"] = df_fc_disp["contact_pct"].apply(lambda c: "Pooled (all)" if c == -1 else f"{int(c)}%")
    df_fc_disp["accuracy"] = df_fc_disp["accuracy"].map(lambda a: f"{a:.4f}")
    exp5_table = df_fc_disp[["config", "n_taxels", "contact_label", "accuracy"]]

    # Confusion pairs
    cm_u = np.load(os.path.join(cfg.paths.results_dir, "confusion_uniform_cnn.npy"))
    cm_m = np.load(os.path.join(cfg.paths.results_dir, "confusion_mole_cnn.npy"))
    top_u = _top_confused_pairs(cm_u, list(cfg.objects.classes), k=3)
    top_m = _top_confused_pairs(cm_m, list(cfg.objects.classes), k=3)

    N_touches = len(cfg.objects.classes) * cfg.sim.touches_per_class
    M_rows = N_touches * len(cfg.sim.contact_fractions)
    pt_files = sorted([f for f in os.listdir(cfg.paths.models_dir) if f.endswith(".pt")])

    lines = []
    lines.append("# Mole-Net Experimental Report (Lite Revision)\n")

    # 1. Summary
    lines.append("## 1. Summary\n")
    lines.append(f"- **Selected minimal sensor count**: **{sel_n} taxels** (layout `mole_pruned_{sel_n}`)")
    if sel_n == cfg.array.uniform.total_taxels:
        lines.append("- **Note**: No pruning was possible within the 5.0 percentage point validation accuracy tolerance; full 80-taxel layout retained (`mole_pruned_cnn` skipped).")
    lines.append(f"- **Full Mole CNN (80 taxels) 100% contact test accuracy**: {mole_cnn_100:.4f} (single seed, no confidence interval)")
    lines.append(f"- **Max end-to-end p95 inference latency**: {max_p95:.3f} ms (budget: {cfg.speed.budget_ms} ms)\n")
    lines.append("### Soft-Target Check (Informational Only)\n")
    lines.append(df_targets.to_markdown(index=False) + "\n")
    if warnings:
        lines.append("### Sanity Check Warnings\n")
        for w in warnings:
            lines.append(f"- `{w}`")
        lines.append("")

    # 2. Setup
    lines.append("## 2. Setup\n")
    lines.append(f"- **Classes ({len(cfg.objects.classes)})**: `{list(cfg.objects.classes)}`")
    lines.append(f"- **Scale variants**: `{list(cfg.objects.scale_variants)}`")
    lines.append(f"- **Orientation mode**: `{cfg.sim.orientation_mode}` (max tilt `{cfg.sim.max_tilt_deg}` deg)")
    lines.append(f"- **Taxel counts per layout**: mole = **{layouts['mole'].n_taxels}**, uniform = **{layouts['uniform'].n_taxels}** (80 / 80)")
    lines.append(f"- **Dataset size**: {N_touches} base touches × {len(cfg.sim.contact_fractions)} contact variants (`{list(cfg.sim.contact_fractions)}`) = **{M_rows} total samples**")
    lines.append(f"- **Split sizes (touches)**: train = {len(splits['train'])}, val = {len(splits['val'])}, test = {len(splits['test'])} (rows: train = {len(splits['train'])*3}, val = {len(splits['val'])*3}, test = {len(splits['test'])*3})")
    lines.append(f"- **Seeds**: data seed = `{cfg.seed}`, training seed = `{cfg.train.seeds}` (single seed, no confidence interval)")
    lines.append(f"- **Models trained**: **{len(pt_files)}** (limit `{cfg.train.max_models}`):")
    for tag, st in t_stats.items():
        lines.append(f"  - `{tag}`: {st['epochs']} epochs in {st['minutes']:.2f} min (best val acc = {st['best_val_acc']:.4f})")
    lines.append(f"- **Pruning method & schedule**: `{cfg.pruning.method}` (**inference-only estimate** on `mole_cnn` without per-step retraining, confirmed by `mole_pruned_cnn` retrain when N < 80), schedule `{list(cfg.pruning.schedule)}`, tolerance = `{cfg.pruning.tolerance_points}` points")
    if MUG_CAVITY_MISSING:
        lines.append("- **Mesh note**: mug cavity missing (fallback solid cylinder used).")
    lines.append(
        f"- **Software versions**: Python `{platform.python_version()}`, NumPy `{np.__version__}`, SciPy `{scipy.__version__}`, "
        f"PyTorch `{torch.__version__}`, scikit-learn `{sklearn.__version__}`, trimesh `{trimesh.__version__}`\n"
    )

    # 3. Exp 1-2
    lines.append("## 3. Experiments 1 & 2 — Layout Comparison across Contact Levels (single seed, no confidence interval)\n")
    lines.append(exp12_table.to_markdown(index=False) + "\n")
    lines.append("\n".join(factual_lines) + "\n")
    lines.append("- Figures: [figures/fig_layouts.png](figures/fig_layouts.png), [figures/sample_touches.png](figures/sample_touches.png), [figures/fig_acc_vs_contact.png](figures/fig_acc_vs_contact.png)\n")

    # 4. Exp 3
    lines.append("## 4. Experiment 3 — Sensor Pruning Curve (Inference-Only Estimate)\n")
    lines.append(df_pr.to_markdown(index=False) + "\n")
    lines.append(f"- **Selected mask**: `n_taxels = {sel_n}`, active taxel IDs = `{sel['active_ids']}`")
    lines.append("- Figures: [figures/fig_pruning_curve.png](figures/fig_pruning_curve.png), [figures/fig_taxel_importance.png](figures/fig_taxel_importance.png)\n")

    # 5. Exp 4
    lines.append("## 5. Experiment 4 — Inference Speed Benchmark\n")
    meta = sp["_meta"]
    lines.append(f"- **Hardware / Platform**: `{meta['platform']}` | Processor: `{meta['processor']}` | Threads: `{meta['threads']}` | Budget: `{meta['budget_ms']} ms`")
    lines.append(f"- **Scope**: {meta['scope']}\n")
    lines.append(df_speed.to_markdown(index=False) + "\n")
    lines.append("- Figure: [figures/fig_speed.png](figures/fig_speed.png)\n")

    # 6. Exp 5
    lines.append("## 6. Experiment 5 — Final Comparison (Uniform vs. Mole-like vs. Pruned; single seed, no confidence interval)\n")
    lines.append(exp5_table.to_markdown(index=False) + "\n")
    lines.append("- Figure: [figures/fig_final_comparison.png](figures/fig_final_comparison.png)\n")

    # 7. Confusion matrices
    lines.append("## 7. Confusion Matrices\n")
    lines.append("- Figures: [figures/fig_confusion_uniform_cnn.png](figures/fig_confusion_uniform_cnn.png), [figures/fig_confusion_mole_cnn.png](figures/fig_confusion_mole_cnn.png)")
    lines.append("- **Three most-confused class pairs (true → predicted: count)**:")
    lines.append("  - **Uniform CNN**: " + ", ".join(f"`{a} → {b}` ({cnt})" for a, b, cnt in top_u))
    lines.append("  - **Mole CNN**: " + ", ".join(f"`{a} → {b}` ({cnt})" for a, b, cnt in top_m) + "\n")

    # 8. Limitations
    lines.append("## 8. Limitations\n")
    lines.append(f"> {VERBATIM_LIMITATION_TEXT}\n")

    # 9. Artefacts list
    lines.append("## 9. Artefacts List\n")
    artefacts = [
        f"{cfg.paths.data_dir}/mole.npz",
        f"{cfg.paths.data_dir}/uniform.npz",
        f"{cfg.paths.data_dir}/mole_taxels.csv",
        f"{cfg.paths.data_dir}/uniform_taxels.csv",
        f"{cfg.paths.data_dir}/splits.json",
        f"{cfg.paths.data_dir}/meta.json",
        f"{cfg.paths.results_dir}/layout_comparison.csv",
        f"{cfg.paths.results_dir}/final_comparison.csv",
        f"{cfg.paths.results_dir}/speed.json",
        f"{cfg.paths.results_dir}/REPORT.md",
        f"{cfg.paths.results_dir}/confusion_uniform_cnn.npy",
        f"{cfg.paths.results_dir}/confusion_mole_cnn.npy",
        f"{cfg.paths.pruning_dir}/pruning_curve.csv",
        f"{cfg.paths.pruning_dir}/selected_mask.json",
        f"{cfg.paths.pruning_dir}/taxel_importance_anova.csv",
        f"{cfg.paths.figures_dir}/fig_layouts.png",
        f"{cfg.paths.figures_dir}/sample_touches.png",
        f"{cfg.paths.figures_dir}/fig_acc_vs_contact.png",
        f"{cfg.paths.figures_dir}/fig_confusion_uniform_cnn.png",
        f"{cfg.paths.figures_dir}/fig_confusion_mole_cnn.png",
        f"{cfg.paths.figures_dir}/fig_pruning_curve.png",
        f"{cfg.paths.figures_dir}/fig_taxel_importance.png",
        f"{cfg.paths.figures_dir}/fig_final_comparison.png",
        f"{cfg.paths.figures_dir}/fig_speed.png",
    ]
    for a in artefacts:
        lines.append(f"- `{a}`")

    report_path = os.path.join(cfg.paths.results_dir, "REPORT.md")
    with open(report_path, "w", encoding="utf-8") as f:
        f.write("\n".join(lines) + "\n")
    return report_path

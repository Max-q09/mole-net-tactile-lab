import os
import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
import seaborn as sns
import numpy as np
import pandas as pd
from molenet.utils import ensure_dir, load_json
from molenet.dataset import load_layout_data

def plot_layouts(cfg, layouts):
    """fig_layouts.png: two scatter panels (x_cm vs y_cm): uniform and mole taxels, equal axes, central rays visually dense."""
    ensure_dir(cfg.paths.figures_dir)
    fig, axes = plt.subplots(1, 2, figsize=(10, 5))
    for ax, name in zip(axes, ["uniform", "mole"]):
        lay = layouts[name]
        df = lay.taxels
        ax.scatter(df.x_cm, df.y_cm, s=28, alpha=0.85, c="tab:blue" if name == "uniform" else "tab:orange", edgecolors="k", linewidths=0.4)
        ax.set_title(f"{name} layout ({lay.n_taxels} taxels)")
        ax.set_xlabel("x (cm)")
        ax.set_ylabel("y (cm)")
        ax.set_aspect("equal", adjustable="box")
        ax.set_xlim(-1.4, 1.4)
        ax.set_ylim(-1.4, 1.4)
        ax.grid(True, linestyle="--", alpha=0.4)
    plt.tight_layout()
    fig.savefig(os.path.join(cfg.paths.figures_dir, "fig_layouts.png"), dpi=150)
    plt.close(fig)

def plot_sample_touches(cfg, layouts):
    """sample_touches.png: one 100 % touch map per class (mole layout) as 22x10 heatmaps."""
    ensure_dir(cfg.paths.figures_dir)
    out_path = os.path.join(cfg.paths.figures_dir, "sample_touches.png")
    mole_npz = os.path.join(cfg.paths.data_dir, "mole.npz")
    if not os.path.exists(mole_npz):
        if os.path.exists(out_path):
            return
        raise FileNotFoundError(mole_npz)
    values, _, labels = load_layout_data(cfg, "mole")
    n_classes = len(cfg.objects.classes)
    ncols = 4 if n_classes <= 8 else 5
    nrows = (n_classes + ncols - 1) // ncols
    fig, axes = plt.subplots(nrows, ncols, figsize=(3 * ncols, 3 * nrows))
    axes = np.atleast_1d(axes).flatten()
    for ci, cname in enumerate(cfg.objects.classes):
        idx = int(np.where(labels == ci)[0][0])
        grid = values[idx, 0]
        ax = axes[ci]
        sns.heatmap(grid, ax=ax, vmin=0.0, vmax=1.0, cmap="viridis", cbar=(ci % ncols == ncols - 1))
        ax.set_title(cname)
        ax.set_xlabel("Col (taxel)")
        ax.set_ylabel("Row (ray)")
    for j in range(n_classes, len(axes)):
        axes[j].axis("off")
    plt.tight_layout()
    fig.savefig(out_path, dpi=150)
    plt.close(fig)

def plot_acc_vs_contact(cfg):
    """fig_acc_vs_contact.png: lines for uniform_80, mole_80, mole_pruned_N (if present); no error bars since 1 seed."""
    ensure_dir(cfg.paths.figures_dir)
    df = pd.read_csv(os.path.join(cfg.paths.results_dir, "final_comparison.csv"))
    df_c = df[df.contact_pct > 0].copy()
    fig, ax = plt.subplots(figsize=(7, 5))
    for cfg_name, grp in df_c.groupby("config", sort=False):
        grp = grp.sort_values("contact_pct")
        ax.plot(grp["contact_pct"], grp["accuracy"], marker="o", linewidth=2, label=cfg_name)
    ax.set_xticks([20, 50, 100])
    ax.set_xlabel("Contact (%)")
    ax.set_ylabel("Test Accuracy")
    ax.set_ylim(0.0, 1.05)
    ax.set_title("Test Accuracy vs. Contact Percentage (CNN, single seed)")
    ax.grid(True, linestyle="--", alpha=0.4)
    ax.legend()
    plt.tight_layout()
    fig.savefig(os.path.join(cfg.paths.figures_dir, "fig_acc_vs_contact.png"), dpi=150)
    plt.close(fig)

def plot_confusion_matrices(cfg):
    """fig_confusion_uniform_cnn.png, fig_confusion_mole_cnn.png: row-normalised confusion matrices, class names on axes."""
    ensure_dir(cfg.paths.figures_dir)
    classes = list(cfg.objects.classes)
    for layout_name in ["uniform", "mole"]:
        cm = np.load(os.path.join(cfg.paths.results_dir, f"confusion_{layout_name}_cnn.npy"))
        row_sums = cm.sum(axis=1, keepdims=True)
        cm_norm = np.divide(cm.astype(float), row_sums, out=np.zeros_like(cm, dtype=float), where=row_sums > 0)
        fig, ax = plt.subplots(figsize=(8, 6.5))
        sns.heatmap(cm_norm, annot=True, fmt=".2f", cmap="Blues", xticklabels=classes, yticklabels=classes, vmin=0.0, vmax=1.0, ax=ax)
        ax.set_title(f"Row-Normalised Confusion Matrix ({layout_name} CNN)")
        ax.set_xlabel("Predicted Class")
        ax.set_ylabel("True Class")
        plt.tight_layout()
        fig.savefig(os.path.join(cfg.paths.figures_dir, f"fig_confusion_{layout_name}_cnn.png"), dpi=150)
        plt.close(fig)

def plot_pruning_curve(cfg):
    """fig_pruning_curve.png: x = number of taxels (descending), y = accuracy; inference-only curve."""
    ensure_dir(cfg.paths.figures_dir)
    df = pd.read_csv(os.path.join(cfg.paths.pruning_dir, "pruning_curve.csv"))
    sel = load_json(os.path.join(cfg.paths.pruning_dir, "selected_mask.json"))
    fig, ax = plt.subplots(figsize=(8, 5))
    x = df["n_taxels"].values
    ax.plot(x, df["val_acc"], marker="o", linewidth=2, label="Val Acc (pooled)")
    ax.plot(x, df["test_acc"], marker="s", linewidth=2, label="Test Acc (pooled)")
    ax.plot(x, df["test_acc_c100"], marker="^", linestyle="--", label="Test Acc (100% contact)")
    ax.plot(x, df["test_acc_c50"], marker="v", linestyle="--", label="Test Acc (50% contact)")
    ax.plot(x, df["test_acc_c20"], marker="d", linestyle="--", label="Test Acc (20% contact)")

    ref_val = float(df["reference_val_acc"].iloc[0])
    thresh = ref_val - cfg.pruning.tolerance_points / 100.0
    ax.axhline(thresh, color="red", linestyle="--", label=f"Threshold ({thresh:.3f})")

    sel_n = int(sel["n_taxels"])
    sel_row = df[df["n_taxels"] == sel_n].iloc[0]
    ax.scatter([sel_n], [sel_row["val_acc"]], s=140, facecolors="none", edgecolors="red", linewidths=2.2, zorder=5, label=f"Selected (N={sel_n})")

    ax.set_xlim(max(x) + 5, min(x) - 5)
    ax.set_xlabel("Active Taxels (descending)")
    ax.set_ylabel("Accuracy")
    ax.set_ylim(0.0, 1.05)
    ax.set_title("Sensor Pruning Curve (Inference-Only Estimate, Mole CNN)")
    ax.grid(True, linestyle="--", alpha=0.4)
    ax.legend()
    plt.tight_layout()
    fig.savefig(os.path.join(cfg.paths.figures_dir, "fig_pruning_curve.png"), dpi=150)
    plt.close(fig)

def plot_taxel_importance(cfg):
    """fig_taxel_importance.png: ANOVA F-score of the 80 mole taxels: scatter at (x_cm, y_cm) coloured by F; pruned-away taxels drawn hollow."""
    ensure_dir(cfg.paths.figures_dir)
    df = pd.read_csv(os.path.join(cfg.paths.pruning_dir, "taxel_importance_anova.csv"))
    sel = load_json(os.path.join(cfg.paths.pruning_dir, "selected_mask.json"))
    active_ids = set(sel["active_ids"])
    is_kept = df["id"].isin(active_ids)

    fig, ax = plt.subplots(figsize=(6.5, 5.5))
    vmin, vmax = float(df["F"].min()), float(df["F"].max())
    if vmax <= vmin:
        vmax = vmin + 1.0
    norm = plt.Normalize(vmin=vmin, vmax=vmax)
    cmap = plt.cm.plasma

    kept_df = df[is_kept]
    pruned_df = df[~is_kept]

    sc = ax.scatter(kept_df.x_cm, kept_df.y_cm, c=kept_df["F"], cmap=cmap, norm=norm, s=55, edgecolors="k", linewidths=0.7, label=f"Retained ({len(kept_df)})")
    if len(pruned_df) > 0:
        pruned_colors = cmap(norm(pruned_df["F"].values))
        ax.scatter(pruned_df.x_cm, pruned_df.y_cm, facecolors="none", edgecolors=pruned_colors, s=55, linewidths=1.8, label=f"Pruned ({len(pruned_df)})")

    cbar = plt.colorbar(sc, ax=ax)
    cbar.set_label("ANOVA F-score")
    ax.set_aspect("equal", adjustable="box")
    ax.set_xlim(-1.4, 1.4)
    ax.set_ylim(-1.4, 1.4)
    ax.set_xlabel("x (cm)")
    ax.set_ylabel("y (cm)")
    ax.set_title("Mole Layout Taxel Importance (ANOVA F-score)")
    ax.grid(True, linestyle="--", alpha=0.4)
    ax.legend(loc="upper right")
    plt.tight_layout()
    fig.savefig(os.path.join(cfg.paths.figures_dir, "fig_taxel_importance.png"), dpi=150)
    plt.close(fig)

def plot_final_comparison(cfg):
    """fig_final_comparison.png: grouped bars: configs on x, groups = contact 100/50/20 %, no error bars; n_taxels in x labels."""
    ensure_dir(cfg.paths.figures_dir)
    df = pd.read_csv(os.path.join(cfg.paths.results_dir, "final_comparison.csv"))
    df_c = df[df.contact_pct > 0].copy()

    tags = list(dict.fromkeys(df_c["config"].tolist()))
    contacts = [100, 50, 20]
    x = np.arange(len(tags))
    width = 0.25

    fig, ax = plt.subplots(figsize=(8, 5))
    for i, c_pct in enumerate(contacts):
        vals = []
        for t in tags:
            sub = df_c[(df_c["config"] == t) & (df_c["contact_pct"] == c_pct)]["accuracy"]
            vals.append(float(sub.iloc[0]))
        ax.bar(x + (i - 1) * width, vals, width, label=f"{c_pct}% contact")

    xlabels = []
    for t in tags:
        n_t = int(df_c[df_c["config"] == t]["n_taxels"].iloc[0])
        xlabels.append(f"{t}\n({n_t} taxels)")
    ax.set_xticks(x)
    ax.set_xticklabels(xlabels)
    ax.set_ylabel("Test Accuracy")
    ax.set_ylim(0.0, 1.05)
    ax.set_title("Final Comparison: Uniform vs. Mole-like vs. Pruned (CNN, single seed)")
    ax.grid(True, axis="y", linestyle="--", alpha=0.4)
    ax.legend()
    plt.tight_layout()
    fig.savefig(os.path.join(cfg.paths.figures_dir, "fig_final_comparison.png"), dpi=150)
    plt.close(fig)

def plot_speed(cfg):
    """fig_speed.png: bar chart of p95 end-to-end latency per config with a dashed 100 ms line."""
    ensure_dir(cfg.paths.figures_dir)
    sp = load_json(os.path.join(cfg.paths.results_dir, "speed.json"))
    tags = [k for k in sp.keys() if k != "_meta"]
    p95s = [float(sp[k]["end_to_end"]["p95_ms"]) for k in tags]

    fig, ax = plt.subplots(figsize=(7, 5))
    x = np.arange(len(tags))
    ax.bar(x, p95s, width=0.45, color="tab:green", edgecolor="k")
    ax.axhline(cfg.speed.budget_ms, color="red", linestyle="--", label=f"Budget ({cfg.speed.budget_ms} ms)")
    ax.set_xticks(x)
    ax.set_xticklabels(tags)
    ax.set_ylabel("End-to-End p95 Latency (ms)")
    ax.set_title("Single-Sample Inference Latency (p95)")
    ax.grid(True, axis="y", linestyle="--", alpha=0.4)
    ax.legend()
    plt.tight_layout()
    fig.savefig(os.path.join(cfg.paths.figures_dir, "fig_speed.png"), dpi=150)
    plt.close(fig)

def generate_all_plots(cfg, layouts):
    plot_layouts(cfg, layouts)
    plot_sample_touches(cfg, layouts)
    plot_acc_vs_contact(cfg)
    plot_confusion_matrices(cfg)
    plot_pruning_curve(cfg)
    plot_taxel_importance(cfg)
    plot_final_comparison(cfg)
    plot_speed(cfg)

import os
import subprocess
import sys
import pandas as pd
import pytest
from molenet.config import load_config
from molenet.utils import load_json
from molenet.report import VERBATIM_LIMITATION_TEXT

ROOT_DIR = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
CONFIG_PATH = os.path.join(ROOT_DIR, "config.yaml")

@pytest.fixture(scope="session")
def smoke_cfg():
    env = os.environ.copy()
    env["PYTHONPATH"] = os.path.join(ROOT_DIR, "src")
    res = subprocess.run(
        [sys.executable, "-m", "molenet.cli", "all", "--smoke", "--config", CONFIG_PATH],
        cwd=ROOT_DIR,
        env=env,
        capture_output=True,
        text=True,
    )
    assert res.returncode == 0, f"cli all --smoke failed:\nSTDOUT:\n{res.stdout}\nSTDERR:\n{res.stderr}"
    return load_config(CONFIG_PATH, smoke=True)

def test_experiments_invariants(smoke_cfg):
    cfg = smoke_cfg
    results_dir = os.path.join(ROOT_DIR, cfg.paths.results_dir)
    figures_dir = os.path.join(ROOT_DIR, cfg.paths.figures_dir)
    models_dir = os.path.join(ROOT_DIR, cfg.paths.models_dir)
    pruning_dir = os.path.join(ROOT_DIR, cfg.paths.pruning_dir)

    # 1. layout_comparison.csv has rows for 2 configs * contact {20, 50, 100, -1}
    df_lc = pd.read_csv(os.path.join(results_dir, "layout_comparison.csv"))
    assert len(df_lc) == 2 * 4
    for cfg_name in ("uniform_80", "mole_80"):
        for c in (20, 50, 100, -1):
            sub = df_lc[(df_lc.config == cfg_name) & (df_lc.contact_pct == c)]
            assert len(sub) == 1

    # 2. All accuracies in [0, 1]
    assert ((df_lc["accuracy"] >= 0.0) & (df_lc["accuracy"] <= 1.0)).all()

    # 3. speed.json contains p95_ms for every tag and _meta
    sp = load_json(os.path.join(results_dir, "speed.json"))
    assert "_meta" in sp
    tags = [k for k in sp.keys() if k != "_meta"]
    assert 2 <= len(tags) <= 3
    for t in tags:
        assert "p95_ms" in sp[t]["end_to_end"]
        assert "p95_ms" in sp[t]["model_only"]

    # 4. REPORT.md contains the verbatim limitation sentence
    with open(os.path.join(results_dir, "REPORT.md"), "r", encoding="utf-8") as f:
        rep = f.read()
    assert VERBATIM_LIMITATION_TEXT in rep

    # 5. Every figure file exists and has size > 0
    expected_figs = [
        "fig_layouts.png",
        "sample_touches.png",
        "fig_acc_vs_contact.png",
        "fig_confusion_uniform_cnn.png",
        "fig_confusion_mole_cnn.png",
        "fig_pruning_curve.png",
        "fig_taxel_importance.png",
        "fig_final_comparison.png",
        "fig_speed.png",
    ]
    for fn in expected_figs:
        fp = os.path.join(figures_dir, fn)
        assert os.path.exists(fp), f"Missing figure: {fp}"
        assert os.path.getsize(fp) > 0, f"Empty figure: {fp}"

    # 6. final_comparison.csv has 2 or 3 distinct configs; models dir has <= 3 .pt files
    df_fc = pd.read_csv(os.path.join(results_dir, "final_comparison.csv"))
    assert ((df_fc["accuracy"] >= 0.0) & (df_fc["accuracy"] <= 1.0)).all()
    fc_tags = list(dict.fromkeys(df_fc["config"].tolist()))
    assert len(fc_tags) in (2, 3)

    pt_files = [f for f in os.listdir(models_dir) if f.endswith(".pt")]
    assert len(pt_files) <= 3

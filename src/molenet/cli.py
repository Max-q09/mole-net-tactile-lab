import argparse
import os
import sys
import torch
from molenet.config import load_config
from molenet.utils import ensure_dir, Timer, load_json
from molenet.geometry import build_layouts
from molenet.meshes import MeshBank
from molenet.simulator import validate_sim
from molenet.dataset import generate_dataset
from molenet.models import build_model
from molenet.experiments import run_main_experiment, run_pruned_model
from molenet.pruning import run_pruning_eval, load_selected_layout
from molenet.speed import run_speed_test
from molenet.plots import generate_all_plots
from molenet.report import generate_report

def cmd_build_meshes(cfg, layouts, bank):
    bank.build_all()

def cmd_validate_sim(cfg, layouts, bank):
    validate_sim(cfg, layouts, bank)

def cmd_generate_data(cfg, layouts, bank):
    generate_dataset(cfg, layouts, bank, cfg.seed)

def cmd_train_main(cfg, layouts, bank):
    # Remove any stale .pt files before training fresh models
    for fn in os.listdir(cfg.paths.models_dir):
        if fn.endswith(".pt"):
            os.remove(os.path.join(cfg.paths.models_dir, fn))
    run_main_experiment(cfg, layouts)

def cmd_prune(cfg, layouts, bank):
    mole_model = build_model("cnn", cfg)
    mole_model.load_state_dict(torch.load(os.path.join(cfg.paths.models_dir, "mole_cnn.pt")))
    mole_model.eval()
    run_pruning_eval(cfg, layouts["mole"], mole_model)

def cmd_train_pruned(cfg, layouts, bank):
    selected = load_json(os.path.join(cfg.paths.pruning_dir, "selected_mask.json"))
    run_pruned_model(cfg, layouts["mole"], selected)

def cmd_speed(cfg, layouts, bank):
    layouts_for_test = {
        "uniform_80": (layouts["uniform"], os.path.join(cfg.paths.models_dir, "uniform_cnn.pt")),
        "mole_80": (layouts["mole"], os.path.join(cfg.paths.models_dir, "mole_cnn.pt")),
    }
    pruned_pt = os.path.join(cfg.paths.models_dir, "mole_pruned_cnn.pt")
    if os.path.exists(pruned_pt):
        sel_layout = load_selected_layout(cfg, layouts["mole"])
        layouts_for_test[sel_layout.name] = (sel_layout, pruned_pt)
    run_speed_test(cfg, layouts_for_test)

def cmd_report(cfg, layouts, bank):
    generate_all_plots(cfg, layouts)
    generate_report(cfg, layouts)

def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("command")
    ap.add_argument("--smoke", action="store_true")
    ap.add_argument("--config", default="config.yaml")
    a = ap.parse_args()
    cfg = load_config(a.config, smoke=a.smoke)
    for d in cfg.paths.values():
        ensure_dir(d)
    layouts = build_layouts(cfg)
    bank = MeshBank(cfg)
    COMMANDS = {
        "build-meshes": cmd_build_meshes,
        "validate-sim": cmd_validate_sim,
        "generate-data": cmd_generate_data,
        "train-main": cmd_train_main,
        "prune": cmd_prune,
        "train-pruned": cmd_train_pruned,
        "speed": cmd_speed,
        "report": cmd_report,
    }
    order = ["build-meshes", "validate-sim", "generate-data", "train-main", "prune", "train-pruned", "speed", "report"]
    if a.command != "all" and a.command not in COMMANDS:
        raise ValueError(f"Unknown command: {a.command}")
    for c in (order if a.command == "all" else [a.command]):
        t = Timer()
        with t:
            COMMANDS[c](cfg, layouts, bank)
        print(f"[{c}] done in {t.dt:.1f}s")
    if a.command == "all":
        pt_files = [f for f in os.listdir(cfg.paths.models_dir) if f.endswith(".pt")]
        k = len(pt_files)
        print(f"MODELS TRAINED: {k} (limit {cfg.train.max_models})")
        if k > cfg.train.max_models:
            sys.exit(1)

if __name__ == "__main__":
    main()

import os
from concurrent.futures import ThreadPoolExecutor
from typing import Any, Dict, Optional
import numpy as np
import pandas as pd
import torch

from molenet.config import Cfg, load_config
from molenet.geometry import Layout, build_layouts
from molenet.meshes import MeshBank
from molenet.simulator import TouchSimulator
from molenet.dataset import load_layout_data, load_splits
from molenet.models import build_model
from molenet.utils import load_json


class AppState:
    def __init__(
        self,
        cfg: Cfg,
        layouts: Dict[str, Layout],
        taxels_valid: bool,
        selected: Optional[dict],
        pruned_layout: Optional[Layout],
        models: Dict[str, torch.nn.Module],
        mole_values: Optional[np.ndarray],
        mole_mask: Optional[np.ndarray],
        mole_labels: Optional[np.ndarray],
        splits: Optional[dict],
        importance_f: Optional[pd.Series],
        executor: Optional[ThreadPoolExecutor],
        sim: Optional[TouchSimulator],
        simulator_ready: bool,
    ):
        self.cfg = cfg
        self.layouts = layouts
        self.taxels_valid = taxels_valid
        self.selected = selected
        self.pruned_layout = pruned_layout
        self.models = models
        self.mole_values = mole_values
        self.mole_mask = mole_mask
        self.mole_labels = mole_labels
        self.splits = splits
        self.importance_f = importance_f
        self.executor = executor
        self.sim = sim
        self.simulator_ready = simulator_ready
        self.pruning_eval_cache: Dict[int, dict] = {}

    @classmethod
    def load(cls) -> "AppState":
        cfg = load_config(os.getenv("MOLENET_CONFIG", "config.yaml"), smoke=os.getenv("MOLENET_SMOKE") == "1")
        layouts = build_layouts(cfg)

        # 1. Verify taxel tables on disk match built layouts (ids, x_cm, y_cm within 1e-6)
        taxels_valid = True
        for name in ("mole", "uniform"):
            csv_path = os.path.join(cfg.paths.data_dir, f"{name}_taxels.csv")
            if not os.path.exists(csv_path):
                taxels_valid = False
                break
            df_disk = pd.read_csv(csv_path)
            df_mem = layouts[name].taxels
            if len(df_disk) != len(df_mem):
                taxels_valid = False
                break
            if not np.array_equal(df_disk["id"].values, df_mem["id"].values):
                taxels_valid = False
                break
            if not np.allclose(df_disk["x_cm"].values, df_mem["x_cm"].values, atol=1e-6):
                taxels_valid = False
                break
            if not np.allclose(df_disk["y_cm"].values, df_mem["y_cm"].values, atol=1e-6):
                taxels_valid = False
                break

        # 2. Selected mask & pruned layout
        sel_path = os.path.join(cfg.paths.pruning_dir, "selected_mask.json")
        selected = load_json(sel_path) if os.path.exists(sel_path) else None
        pruned_layout = None
        if selected is not None:
            n_sel = int(selected["n_taxels"])
            if n_sel < cfg.array.uniform.total_taxels:
                pruned_layout = layouts["mole"].with_active_ids(selected["active_ids"], f"mole_pruned_{n_sel}")

        # 3. Models
        models: Dict[str, torch.nn.Module] = {}
        for tag in ("uniform_cnn", "mole_cnn", "mole_pruned_cnn"):
            pt_path = os.path.join(cfg.paths.models_dir, f"{tag}.pt")
            if os.path.exists(pt_path):
                m = build_model("cnn", cfg)
                m.load_state_dict(torch.load(pt_path, map_location="cpu"))
                m.eval()
                models[tag] = m

        # 4. Mole dataset + splits for pruning eval
        mole_values = mole_mask = mole_labels = splits = None
        mole_npz = os.path.join(cfg.paths.data_dir, "mole.npz")
        splits_json = os.path.join(cfg.paths.data_dir, "splits.json")
        if os.path.exists(mole_npz) and os.path.exists(splits_json):
            mole_values, mole_mask, mole_labels = load_layout_data(cfg, "mole")
            splits = load_splits(cfg)

        # 5. Importance CSV
        importance_f = None
        imp_path = os.path.join(cfg.paths.pruning_dir, "taxel_importance_anova.csv")
        if os.path.exists(imp_path):
            imp_df = pd.read_csv(imp_path, index_col=0)
            if "F" in imp_df.columns:
                importance_f = imp_df["F"]

        # 6. SimWorker (dedicated single thread for PyBullet; DO NOT rebuild meshes)
        executor: Optional[ThreadPoolExecutor] = None
        sim: Optional[TouchSimulator] = None
        simulator_ready = False
        meshes_exist = all(os.path.exists(os.path.join(cfg.paths.mesh_dir, f"{c}.obj")) and
                           os.path.exists(os.path.join(cfg.paths.mesh_dir, f"{c}_vertices.npy"))
                           for c in cfg.objects.classes)
        if meshes_exist:
            executor = ThreadPoolExecutor(max_workers=1)
            bank = MeshBank(cfg)
            sim = executor.submit(lambda: TouchSimulator(cfg, bank, layouts)).result()
            simulator_ready = True

        return cls(
            cfg=cfg,
            layouts=layouts,
            taxels_valid=taxels_valid,
            selected=selected,
            pruned_layout=pruned_layout,
            models=models,
            mole_values=mole_values,
            mole_mask=mole_mask,
            mole_labels=mole_labels,
            splits=splits,
            importance_f=importance_f,
            executor=executor,
            sim=sim,
            simulator_ready=simulator_ready,
        )

    def artefact_flags(self) -> Dict[str, bool]:
        p = self.cfg.paths
        return {
            "final_comparison": os.path.exists(os.path.join(p.results_dir, "final_comparison.csv")),
            "pruning_curve": os.path.exists(os.path.join(p.pruning_dir, "pruning_curve.csv")),
            "speed": os.path.exists(os.path.join(p.results_dir, "speed.json")),
            "report": os.path.exists(os.path.join(p.results_dir, "REPORT.md")),
        }

    def close(self):
        if self.sim is not None and self.executor is not None:
            try:
                self.executor.submit(self.sim.close).result()
            except Exception:
                pass
        if self.executor is not None:
            self.executor.shutdown(wait=False)

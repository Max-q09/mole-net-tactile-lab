import os
import numpy as np
from tqdm import tqdm
from molenet.utils import make_rng, ensure_dir, save_json, load_json
from molenet.simulator import TouchSimulator, choose_arc_start, apply_arc

def generate_dataset(cfg, layouts, bank, seed) -> None:
    ensure_dir(cfg.paths.data_dir)
    rng = make_rng(seed)
    sim = TouchSimulator(cfg, bank, layouts)
    C = len(cfg.objects.classes); N_per = cfg.sim.touches_per_class; N = C * N_per
    names = sorted(layouts.keys())
    fracs = cfg.sim.contact_fractions; V = len(fracs); R_, C_ = cfg.array.n_rays, cfg.array.n_cols
    values = {nm: np.zeros((N, V, R_, C_), np.float32) for nm in names}
    labels = np.zeros(N, np.int16); meta = dict(scale_idx=[], quat=[], t=[], gap=[], arc_start=[])
    n = 0
    for ci in range(C):
        for _ in tqdm(range(N_per)):
            for attempt in range(cfg.sim.max_resample_attempts):
                pose = sim.sample_pose(rng, ci)
                out  = sim.cast(ci, pose, rng)
                if all(out[nm][1].sum() >= cfg.sim.min_hit_taxels for nm in names): break
            else:
                raise RuntimeError(f"no valid pose for class {ci} after {cfg.sim.max_resample_attempts} attempts")
            grids = {nm: layouts[nm].vector_to_grid(out[nm][0]) for nm in names}
            hit_rows = {nm: (grids[nm] > 0).any(axis=1) for nm in names}
            arcs = []
            for v, f in enumerate(fracs):
                n_keep = int(round(f * R_))
                start = 0 if f == 1.0 else choose_arc_start(rng, hit_rows, n_keep, R_)
                arcs.append(start)
                for nm in names:
                    values[nm][n, v] = grids[nm] if f == 1.0 else apply_arc(grids[nm], start, n_keep)
            labels[n] = ci; meta["scale_idx"].append(pose["scale_idx"]); meta["quat"].append(pose["quat"])
            meta["t"].append(pose["t"]); meta["gap"].append(pose["gap"]); meta["arc_start"].append(arcs)
            n += 1
    sim.close()
    for nm in names:
        np.savez_compressed(os.path.join(cfg.paths.data_dir, f"{nm}.npz"),
                            values=values[nm], mask=layouts[nm].mask, labels=labels,
                            scale_idx=np.array(meta["scale_idx"]), quat=np.array(meta["quat"]),
                            t=np.array(meta["t"]), gap=np.array(meta["gap"]), arc_start=np.array(meta["arc_start"]))
    # taxel tables for reproducibility
    for nm in names: layouts[nm].taxels.to_csv(os.path.join(cfg.paths.data_dir, f"{nm}_taxels.csv"), index=False)
    save_json(dict(classes=cfg.objects.classes, fractions=fracs, N=N, seed=seed,
                   scales=cfg.objects.scale_variants, config_sim=cfg.sim), os.path.join(cfg.paths.data_dir, "meta.json"))
    make_splits(cfg, labels, seed)

def make_splits(cfg, labels, seed):
    rng = make_rng(seed + 1)
    tr, va, te = [], [], []
    for c in np.unique(labels):
        idx = np.where(labels == c)[0]; rng.shuffle(idx)
        n = len(idx); n_tr = int(round(cfg.data.split.train * n)); n_va = int(round(cfg.data.split.val * n))
        tr += idx[:n_tr].tolist(); va += idx[n_tr:n_tr+n_va].tolist(); te += idx[n_tr+n_va:].tolist()
    save_json(dict(train=sorted(tr), val=sorted(va), test=sorted(te)), os.path.join(cfg.paths.data_dir, "splits.json"))

def load_layout_data(cfg, layout_name):
    z = np.load(os.path.join(cfg.paths.data_dir, f"{layout_name}.npz"))
    return z["values"], z["mask"], z["labels"].astype(np.int64)          # [N,3,22,10], [22,10], [N]

def load_splits(cfg): return load_json(os.path.join(cfg.paths.data_dir, "splits.json"))

def build_split_tensors(values, labels, touch_idx, mask):
    """-> X float32 [M,2,22,10], y int64 [M], contact int64 [M]  with M = len(touch_idx)*3.
       Row order: for touch in touch_idx: variants 0,1,2.
       X[:,0] = values * mask ; X[:,1] = mask (broadcast)."""
    sel = values[touch_idx]                            # [n,3,22,10]
    n, V, R_, C_ = sel.shape
    vals = (sel * mask[None, None]).reshape(n*V, R_, C_)
    X = np.stack([vals, np.broadcast_to(mask, vals.shape).astype(np.float32)], axis=1).astype(np.float32)
    y = np.repeat(labels[touch_idx], V)
    contact = np.tile(np.arange(V), n)
    return X, y, contact

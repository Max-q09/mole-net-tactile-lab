from dataclasses import dataclass
import numpy as np
import pandas as pd

@dataclass
class Layout:
    name: str                    # "mole" | "uniform" | "mole_pruned_<N>"
    taxels: pd.DataFrame         # columns: id,row,col,r_cm,theta_deg,x_cm,y_cm  (sorted by row, col; id = 0..n-1)
    mask: np.ndarray             # uint8 [22, 10], 1 where taxel exists AND is active
    n_rows: int = 22
    n_cols: int = 10

    @property
    def n_taxels(self): return len(self.taxels)           # ACTIVE taxels only

    def id_grid(self) -> np.ndarray:
        """int [22,10], taxel id at (row,col) or -1."""
        g = -np.ones((self.n_rows, self.n_cols), dtype=int)
        g[self.taxels.row.values, self.taxels.col.values] = self.taxels.id.values
        return g

    def vector_to_grid(self, vec) -> np.ndarray:
        """vec: float [n_taxels] ordered by taxels DataFrame rows (.values order; for pruned layouts id is NOT contiguous) -> grid float32 [22,10] (zeros elsewhere)."""
        g = np.zeros((self.n_rows, self.n_cols), dtype=np.float32)
        g[self.taxels.row.values, self.taxels.col.values] = vec
        return g

    def grid_to_vector(self, grid) -> np.ndarray:
        return grid[self.taxels.row.values, self.taxels.col.values]

    def with_active_ids(self, active_ids, name) -> "Layout":
        """Return new Layout containing only taxels whose id is in active_ids.
        IDs are preserved from the PARENT layout (do NOT renumber) so masks and rankings stay comparable;
        'taxels' keeps original ids, mask recomputed."""
        keep = self.taxels[self.taxels.id.isin(set(active_ids))].copy()
        mask = np.zeros((self.n_rows, self.n_cols), dtype=np.uint8)
        mask[keep.row.values, keep.col.values] = 1
        return Layout(name=name, taxels=keep.reset_index(drop=True), mask=mask, n_rows=self.n_rows, n_cols=self.n_cols)

def _angle_deg(k, cfg):
    return cfg.array.midline_deg + (k - (cfg.array.n_rays - 1) / 2.0) * cfg.array.fan_step_deg
    # (n_rays-1)/2 = 10.5

def _make_layout(name, counts_per_row, radii_fn, cfg) -> Layout:
    rows = []
    tid = 0
    for k in range(cfg.array.n_rays):
        n = counts_per_row[k]
        radii = radii_fn(k, n)                       # ascending array length n
        th = _angle_deg(k, cfg)
        for j, r in enumerate(radii):
            rows.append(dict(id=tid, row=k, col=j, r_cm=float(r), theta_deg=th,
                             x_cm=float(r*np.cos(np.deg2rad(th))),
                             y_cm=float(r*np.sin(np.deg2rad(th)))))
            tid += 1
    df = pd.DataFrame(rows)
    mask = np.zeros((cfg.array.n_rays, cfg.array.n_cols), dtype=np.uint8)
    mask[df.row.values, df.col.values] = 1
    return Layout(name=name, taxels=df, mask=mask, n_rows=cfg.array.n_rays, n_cols=cfg.array.n_cols)

def build_mole_layout(cfg) -> Layout:
    a = cfg.array.mole
    counts = [a.central_taxels if k in a.central_rows else a.outer_taxels for k in range(cfg.array.n_rays)]
    def radii(k, n):
        lo, hi = a.central_r_cm if k in a.central_rows else a.outer_r_cm
        return np.linspace(lo, hi, n)               # API: numpy.linspace (inclusive endpoints)
    return _make_layout("mole", counts, radii, cfg)

def build_uniform_layout(cfg) -> Layout:
    a = cfg.array.uniform
    n_rays = cfg.array.n_rays
    base = -(-a.total_taxels // n_rays)              # ceil division
    n_lo = base * n_rays - a.total_taxels
    counts = []
    for k in range(n_rays):
        is_low = ((k + 1) * n_lo) // n_rays > (k * n_lo) // n_rays
        counts.append(base - 1 if is_low else base)
    assert sum(counts) == a.total_taxels
    def radii(k, n): return np.linspace(a.r_cm[0], a.r_cm[1], n)
    return _make_layout("uniform", counts, radii, cfg)

def build_layouts(cfg) -> dict:
    return {"mole": build_mole_layout(cfg), "uniform": build_uniform_layout(cfg)}

import os
import numpy as np
from molenet.config import load_config
from molenet.geometry import build_layouts

CONFIG_PATH = os.path.join(os.path.dirname(__file__), "..", "config.yaml")

def test_geometry_invariants():
    cfg = load_config(CONFIG_PATH, smoke=True)
    layouts = build_layouts(cfg)
    mole = layouts["mole"]
    uniform = layouts["uniform"]

    # 1. mole.n_taxels == uniform.n_taxels == 80
    assert mole.n_taxels == 80
    assert uniform.n_taxels == 80

    # 2. Mole: rows 10 and 11 have 10 taxels, all other rows 3
    mole_counts = mole.taxels.groupby("row").size().to_dict()
    for k in range(cfg.array.n_rays):
        expected = 10 if k in (10, 11) else 3
        assert mole_counts[k] == expected

    # 3. Uniform: exactly 8 rows with 3 taxels and 14 rows with 4
    unif_counts = list(uniform.taxels.groupby("row").size().values)
    assert unif_counts.count(3) == 8
    assert unif_counts.count(4) == 14

    for lay in (mole, uniform):
        # 4. mask.sum() == n_taxels; mask.shape == (22, 10)
        assert lay.mask.shape == (22, 10)
        assert int(lay.mask.sum()) == lay.n_taxels

        # 5. No two taxels in the same layout share an (x, y) position (tolerance 1e-9)
        xy = lay.taxels[["x_cm", "y_cm"]].values
        diffs = xy[:, None, :] - xy[None, :, :]
        dists = np.linalg.norm(diffs, axis=-1)
        np.fill_diagonal(dists, np.inf)
        assert dists.min() > 1e-9

        # 6. All taxel radii <= 1.2 + 1e-9 (inside array radius)
        assert (lay.taxels["r_cm"].values <= 1.2 + 1e-9).all()

        # 7. id_grid() round-trips: grid_to_vector(vector_to_grid(v)) == v
        idg = lay.id_grid()
        assert (idg >= 0).sum() == lay.n_taxels
        v = np.arange(lay.n_taxels, dtype=np.float32)
        g = lay.vector_to_grid(v)
        v_back = lay.grid_to_vector(g)
        assert np.allclose(v, v_back)

    # 8. Row 10/11 angles are -90 -/+ 6.75 (i.e. -96.75 and -83.25)
    th10 = mole.taxels[mole.taxels.row == 10]["theta_deg"].iloc[0]
    th11 = mole.taxels[mole.taxels.row == 11]["theta_deg"].iloc[0]
    assert abs(th10 - (-96.75)) < 1e-9
    assert abs(th11 - (-83.25)) < 1e-9

    # Also test with_active_ids preserves original parent IDs
    sub = mole.with_active_ids([0, 5, 79], "mole_pruned_3")
    assert sub.n_taxels == 3
    assert int(sub.mask.sum()) == 3
    assert list(sub.taxels.id.values) == [0, 5, 79]
    v_sub = np.array([0.1, 0.5, 0.9], dtype=np.float32)
    assert np.allclose(sub.grid_to_vector(sub.vector_to_grid(v_sub)), v_sub)

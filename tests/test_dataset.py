import os
import numpy as np
from molenet.config import load_config
from molenet.geometry import build_layouts
from molenet.meshes import MeshBank
from molenet.dataset import generate_dataset, load_layout_data, load_splits

CONFIG_PATH = os.path.join(os.path.dirname(__file__), "..", "config.yaml")

def test_dataset_invariants(tmp_path):
    cfg = load_config(CONFIG_PATH, smoke=True)
    cfg.paths.mesh_dir = str(tmp_path / "meshes")
    cfg.paths.data_dir = str(tmp_path / "touch1")
    bank = MeshBank(cfg)
    bank.build_all()
    layouts = build_layouts(cfg)

    generate_dataset(cfg, layouts, bank, cfg.seed)

    C = len(cfg.objects.classes)
    N_per = cfg.sim.touches_per_class
    N = C * N_per

    z_mole = np.load(os.path.join(cfg.paths.data_dir, "mole.npz"))
    z_unif = np.load(os.path.join(cfg.paths.data_dir, "uniform.npz"))

    for nm in ("mole", "uniform"):
        values, mask, labels = load_layout_data(cfg, nm)
        # 1. values.shape == (N, 3, 22, 10), dtype float32, min >= 0, max <= 1
        assert values.shape == (N, 3, 22, 10)
        assert values.dtype == np.float32
        assert values.min() >= 0.0
        assert values.max() <= 1.0

        # 2. Positions outside the mask are exactly 0 in every variant
        outside = (mask == 0)
        assert (values[:, :, outside] == 0.0).all()

        # 3. Variant 0 != all zeros for every touch; >= min_hit_taxels non-zero entries in both layouts
        v0_hits = (values[:, 0] > 0).sum(axis=(1, 2))
        assert (v0_hits >= cfg.sim.min_hit_taxels).all()

        # 4. Variant 1 (50%) has non-zero entries only in a window of 11 consecutive rows;
        #    variant 2 (20%) only in a window of 4 consecutive rows
        for i in range(N):
            for v_idx, win in [(1, 11), (2, 4)]:
                nz_rows = np.where((values[i, v_idx] > 0).any(axis=1))[0]
                if len(nz_rows) > 0:
                    assert (nz_rows.max() - nz_rows.min() + 1) <= win

        # 5. Variant v values <= variant 0 values element-wise
        assert (values[:, 1] <= values[:, 0]).all()
        assert (values[:, 2] <= values[:, 0]).all()

        # 8. Class counts in each layout file equal touches_per_class
        for ci in range(C):
            assert (labels == ci).sum() == N_per

    # 6. Splits: disjoint, union = all N, per-class proportions within 1 touch of 70/15/15
    sp = load_splits(cfg)
    tr, va, te = set(sp["train"]), set(sp["val"]), set(sp["test"])
    assert tr.isdisjoint(va) and tr.isdisjoint(te) and va.isdisjoint(te)
    assert tr | va | te == set(range(N))
    labels = z_mole["labels"]
    for ci in range(C):
        c_tr = sum(labels[i] == ci for i in tr)
        c_va = sum(labels[i] == ci for i in va)
        c_te = sum(labels[i] == ci for i in te)
        assert abs(c_tr - 0.70 * N_per) <= 1
        assert abs(c_va - 0.15 * N_per) <= 1
        assert abs(c_te - 0.15 * N_per) <= 1

    # 9. Mole and uniform files share identical labels, quat, t, gap, arc_start
    for key in ("labels", "quat", "t", "gap", "arc_start"):
        assert np.array_equal(z_mole[key], z_unif[key]), f"mismatch on {key}"

    # 7. Determinism: generating twice with the same seed (smoke size) yields identical values
    cfg2 = load_config(CONFIG_PATH, smoke=True)
    cfg2.paths.mesh_dir = cfg.paths.mesh_dir
    cfg2.paths.data_dir = str(tmp_path / "touch2")
    generate_dataset(cfg2, layouts, bank, cfg2.seed)
    vals1, _, _ = load_layout_data(cfg, "mole")
    vals2, _, _ = load_layout_data(cfg2, "mole")
    assert np.array_equal(vals1, vals2)

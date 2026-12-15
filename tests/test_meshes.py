import os
import numpy as np
from molenet.config import load_config
from molenet.meshes import MeshBank

CONFIG_PATH = os.path.join(os.path.dirname(__file__), "..", "config.yaml")

def test_meshes_invariants(tmp_path):
    cfg = load_config(CONFIG_PATH, smoke=True)
    cfg.paths.mesh_dir = str(tmp_path / "meshes")
    bank = MeshBank(cfg)
    bank.build_all()

    classes = list(cfg.objects.classes)
    assert len(classes) == 2

    # 1. OBJ files + _vertices.npy exist after build_all()
    for name in classes:
        assert os.path.exists(bank.obj_path(name))
        assert os.path.exists(os.path.join(cfg.paths.mesh_dir, f"{name}_vertices.npy"))

    # 2. Each class: vertices.shape[1] == 3, no NaN, bounding-box centre within 1e-4 of origin
    for name in classes:
        v = bank.vertices(name)
        assert v.ndim == 2 and v.shape[1] == 3
        assert not np.isnan(v).any()
        bb_center = 0.5 * (v.min(axis=0) + v.max(axis=0))
        assert np.linalg.norm(bb_center) < 1e-4, f"{name} center offset: {bb_center}"

    # 3. Bounding-box extents sanity (+-5 %)
    expected_extents = {
        "cube": np.array([3.0, 3.0, 3.0]),
        "sphere": np.array([3.2, 3.2, 3.2]),
    }
    for name, exp in expected_extents.items():
        v = bank.vertices(name)
        ext = v.max(axis=0) - v.min(axis=0)
        rel_err = np.abs(ext - exp) / exp
        assert (rel_err <= 0.05).all(), f"{name} extents {ext} vs expected {exp}"

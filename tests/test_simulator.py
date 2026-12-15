import os
import numpy as np
from molenet.config import load_config
from molenet.geometry import build_layouts
from molenet.meshes import MeshBank
from molenet.simulator import TouchSimulator, run_analytic_sphere_test
from molenet.utils import make_rng

CONFIG_PATH = os.path.join(os.path.dirname(__file__), "..", "config.yaml")

def test_simulator_suite(tmp_path):
    cfg = load_config(CONFIG_PATH, smoke=True)
    cfg.paths.mesh_dir = str(tmp_path / "meshes")
    bank = MeshBank(cfg)
    bank.build_all()
    layouts = build_layouts(cfg)

    # 1. Analytic sphere test (file 04 §7), tolerance 0.02, both layouts
    passed, max_err = run_analytic_sphere_test(cfg, bank, layouts)
    assert passed, f"Analytic sphere test failed with max_err={max_err}"
    assert max_err < 0.02

    sim = TouchSimulator(cfg, bank, layouts)
    try:
        # 2. Miss test: place cube at lateral offset 10 cm => all values 0
        cube_idx = list(cfg.objects.classes).index("cube")
        miss_pose = dict(
            scale_idx=0,
            quat=np.array([0.0, 0.0, 0.0, 1.0]),
            t=np.array([10.0, 0.0, 1.8]),
            gap=0.3,
        )
        out_miss = sim.cast(cube_idx, miss_pose, make_rng(123))
        for nm in layouts:
            vals, hits = out_miss[nm]
            assert (vals == 0.0).all()
            assert not hits.any()

        # 3. Determinism: same rng seed => identical touch vector
        hit_pose = dict(
            scale_idx=0,
            quat=np.array([0.0, 0.0, 0.0, 1.0]),
            t=np.array([0.0, 0.0, 1.7]),
            gap=0.2,
        )
        out1 = sim.cast(cube_idx, hit_pose, make_rng(999))
        out2 = sim.cast(cube_idx, hit_pose, make_rng(999))
        for nm in layouts:
            assert np.array_equal(out1[nm][0], out2[nm][0])
            assert np.array_equal(out1[nm][1], out2[nm][1])

        # 4. Parking: after cast, a second cast with a different class returns no hits from the first class
        sphere_idx = list(cfg.objects.classes).index("sphere")
        out_park = sim.cast(sphere_idx, miss_pose, make_rng(456))
        for nm in layouts:
            vals, hits = out_park[nm]
            assert (vals == 0.0).all()
            assert not hits.any()

        # 5. Noise: misses stay exactly 0; hits within [0, 1]
        partial_pose = dict(
            scale_idx=0,
            quat=np.array([0.0, 0.0, 0.0, 1.0]),
            t=np.array([1.2, 0.0, 1.7]),
            gap=0.2,
        )
        out_noise = sim.cast(cube_idx, partial_pose, make_rng(777))
        for nm in layouts:
            vals, hits = out_noise[nm]
            assert hits.any() and (~hits).any()
            assert (vals[~hits] == 0.0).all()
            assert (vals[hits] >= 0.0).all() and (vals[hits] <= 1.0).all()
    finally:
        sim.close()

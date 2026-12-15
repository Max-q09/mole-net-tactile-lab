import os
import copy
import numpy as np
import pybullet as p
from scipy.spatial.transform import Rotation
from molenet.utils import make_rng, ensure_dir

class TouchSimulator:
    def __init__(self, cfg, mesh_bank, layouts: dict):      # layouts: {"mole": Layout, "uniform": Layout}
        self.cfg, self.bank, self.layouts = cfg, mesh_bank, layouts
        self.classes = list(cfg.objects.classes)
        self.scales  = list(cfg.objects.scale_variants)
        self.reach   = cfg.sim.reach_cm
        self.park    = list(cfg.sim.park_position_cm)
        self.client  = p.connect(p.DIRECT)
        self.bodies  = {}                                     # (class_idx, scale_idx) -> body_id
        for ci, cname in enumerate(self.classes):
            for si, s in enumerate(self.scales):
                cs = p.createCollisionShape(p.GEOM_MESH, fileName=mesh_bank.obj_path(cname),
                                            meshScale=[s, s, s],
                                            flags=p.GEOM_FORCE_CONCAVE_TRIMESH,
                                            physicsClientId=self.client)
                bid = p.createMultiBody(baseMass=0, baseCollisionShapeIndex=cs,
                                        basePosition=self.park, physicsClientId=self.client)
                self.bodies[(ci, si)] = bid
        # Ray origins/targets for BOTH layouts concatenated (order: layout names sorted ["mole","uniform"])
        self.layout_names = sorted(layouts.keys())
        self.ray_from, self.ray_to, self.slices = [], [], {}
        pos = 0
        for name in self.layout_names:
            t = layouts[name].taxels
            for x, y in zip(t.x_cm.values, t.y_cm.values):
                self.ray_from.append([x, y, 0.0]); self.ray_to.append([x, y, self.reach])
            self.slices[name] = slice(pos, pos + len(t)); pos += len(t)

    def close(self): p.disconnect(physicsClientId=self.client)

    def sample_pose(self, rng, class_idx):
        cfg = self.cfg.sim
        si = int(rng.integers(len(self.scales)))
        s  = self.scales[si]
        # --- orientation ---
        if cfg.orientation_mode == "full_so3":
            q = rng.normal(size=4); q /= np.linalg.norm(q)              # uniform on SO(3)
            R = Rotation.from_quat(q)                                    # API: scipy Rotation.from_quat (xyzw)
        else:  # "tilted"
            yaw   = rng.uniform(0, 360)
            pitch = rng.uniform(-cfg.max_tilt_deg, cfg.max_tilt_deg)
            roll  = rng.uniform(-cfg.max_tilt_deg, cfg.max_tilt_deg)
            R = Rotation.from_euler("zyx", [yaw, pitch, roll], degrees=True)
        # --- lateral offset: uniform over a disc ---
        rho = cfg.lateral_offset_max_cm * np.sqrt(rng.uniform())
        ang = rng.uniform(0, 2*np.pi)
        tx, ty = rho*np.cos(ang), rho*np.sin(ang)
        # --- gap: nearest object point to z=0 plane ---
        gap = rng.uniform(cfg.gap_cm[0], cfg.gap_cm[1])
        V = self.bank.vertices(self.classes[class_idx]) * s              # [V,3] scaled
        min_z = (R.apply(V))[:, 2].min()                                 # API: Rotation.apply
        tz = gap - min_z                                                 # so lowest point sits at z = gap
        return dict(scale_idx=si, quat=R.as_quat(), t=np.array([tx, ty, tz]), gap=gap)

    def cast(self, class_idx, pose, rng):
        """Returns dict layout_name -> float32 vector [n_taxels] (noisy values) and hit mask."""
        bid = self.bodies[(class_idx, pose["scale_idx"])]
        p.resetBasePositionAndOrientation(bid, pose["t"].tolist(), pose["quat"].tolist(), physicsClientId=self.client)
        p.performCollisionDetection(physicsClientId=self.client)
        res = p.rayTestBatch(self.ray_from, self.ray_to, physicsClientId=self.client)
        # park again
        p.resetBasePositionAndOrientation(bid, self.park, [0,0,0,1], physicsClientId=self.client)
        p.performCollisionDetection(physicsClientId=self.client)
        frac = np.array([r[2] for r in res]);  hit = np.array([r[0] == bid for r in res])
        clean = np.where(hit, 1.0 - frac, 0.0)
        out = {}
        for name in self.layout_names:
            sl = self.slices[name]
            v, h = clean[sl].copy(), hit[sl]
            noise = rng.normal(0.0, self.cfg.sim.sensor_noise_std, size=v.shape)   # ALWAYS draw (keeps rng stream aligned)
            v = np.where(h, np.clip(v + noise, 0.0, 1.0), 0.0)
            out[name] = (v.astype(np.float32), h)
        return out

def contact_arc_starts(n_rays_total, n_keep):
    return list(range(0, n_rays_total - n_keep + 1))

def choose_arc_start(rng, hit_rows_by_layout, n_keep, n_rows=22):
    """hit_rows_by_layout: {name: bool[22]}  (True if ANY taxel in that row was hit, 100% contact).
    Choose start uniformly among starts whose window has >=1 hit row in EVERY layout.
    If none exist, choose the start maximising the summed hit-row count (ties -> smallest start)."""
    starts = contact_arc_starts(n_rows, n_keep)
    counts = {nm: [hr[s:s+n_keep].sum() for s in starts] for nm, hr in hit_rows_by_layout.items()}
    valid = [i for i in range(len(starts)) if all(counts[nm][i] >= 1 for nm in counts)]
    if valid: return starts[int(rng.choice(valid))]
    totals = [sum(counts[nm][i] for nm in counts) for i in range(len(starts))]
    return starts[int(np.argmax(totals))]

def apply_arc(values_grid, start, n_keep):
    out = np.zeros_like(values_grid); out[start:start+n_keep, :] = values_grid[start:start+n_keep, :]; return out

def run_analytic_sphere_test(cfg, bank, layouts) -> tuple[bool, float]:
    """Analytic sphere test from spec 04 §7.
    1. Build sphere mesh (class sphere, scale 1.0, radius R = 1.6).
    2. Pose: identity rotation, t = (0, 0, gap + R) with gap = 0.3.
    3. Cast with zero noise (set noise std 0 for the test).
    4. For each taxel with r <= 1.2: expected hit z = (gap + R) - sqrt(R^2 - x^2 - y^2); expected value = 1 - z/reach.
    5. PASS if max |value - expected| < 0.02 for all taxels in both layouts.
    """
    test_cfg = copy.deepcopy(cfg)
    test_cfg.sim.sensor_noise_std = 0.0
    if 1.0 not in test_cfg.objects.scale_variants:
        test_cfg.objects.scale_variants = [1.0]
    scale_idx = list(test_cfg.objects.scale_variants).index(1.0)
    sphere_idx = list(test_cfg.objects.classes).index("sphere")

    sim = TouchSimulator(test_cfg, bank, layouts)
    try:
        R = 1.6
        gap = 0.3
        pose = dict(
            scale_idx=scale_idx,
            quat=np.array([0.0, 0.0, 0.0, 1.0]),
            t=np.array([0.0, 0.0, gap + R]),
            gap=gap,
        )
        rng = make_rng(test_cfg.seed)
        out = sim.cast(sphere_idx, pose, rng)
        max_err = 0.0
        reach = test_cfg.sim.reach_cm
        for name, lay in layouts.items():
            vals, _ = out[name]
            x = lay.taxels.x_cm.values
            y = lay.taxels.y_cm.values
            expected_z = (gap + R) - np.sqrt(R**2 - x**2 - y**2)
            expected_val = 1.0 - expected_z / reach
            err = float(np.max(np.abs(vals - expected_val)))
            if err > max_err:
                max_err = err
        passed = max_err < 0.02
        return passed, max_err
    finally:
        sim.close()

def save_sample_touches_figure(cfg, bank, layouts, out_path=None):
    """For each class, one 100%-contact touch map (mole layout) as a heatmap (spec 04 §7 & spec 07 §6)."""
    import matplotlib
    matplotlib.use("Agg")
    import matplotlib.pyplot as plt
    import seaborn as sns

    if out_path is None:
        ensure_dir(cfg.paths.figures_dir)
        out_path = os.path.join(cfg.paths.figures_dir, "sample_touches.png")
    else:
        ensure_dir(os.path.dirname(out_path) or ".")

    rng = make_rng(cfg.seed)
    sim = TouchSimulator(cfg, bank, layouts)
    mole = layouts["mole"]
    names = sorted(layouts.keys())
    try:
        n_classes = len(cfg.objects.classes)
        fig, axes = plt.subplots(2, 5, figsize=(15, 6))
        axes = axes.flatten()
        for ci, cname in enumerate(cfg.objects.classes):
            for _ in range(cfg.sim.max_resample_attempts):
                pose = sim.sample_pose(rng, ci)
                out = sim.cast(ci, pose, rng)
                if all(out[nm][1].sum() >= cfg.sim.min_hit_taxels for nm in names):
                    break
            grid = mole.vector_to_grid(out["mole"][0])
            ax = axes[ci]
            sns.heatmap(grid, ax=ax, vmin=0.0, vmax=1.0, cmap="viridis", cbar=(ci % 5 == 4))
            ax.set_title(cname)
            ax.set_xlabel("Col (taxel)")
            ax.set_ylabel("Row (ray)")
        plt.tight_layout()
        fig.savefig(out_path, dpi=150)
        plt.close(fig)
    finally:
        sim.close()

def validate_sim(cfg, layouts, bank) -> bool:
    passed, max_err = run_analytic_sphere_test(cfg, bank, layouts)
    status = "PASS" if passed else "FAIL"
    print(f"VALIDATE-SIM: {status} (max_error={max_err:.6f})")
    if not passed:
        raise RuntimeError(f"VALIDATE-SIM: FAIL (max_error={max_err:.6f})")
    save_sample_touches_figure(cfg, bank, layouts)
    return passed

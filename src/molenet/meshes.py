import os
import numpy as np
import trimesh
from molenet.utils import ensure_dir

def make_torus(major, minor, n_major=48, n_minor=24):
    u = np.linspace(0, 2*np.pi, n_major, endpoint=False)
    v = np.linspace(0, 2*np.pi, n_minor, endpoint=False)
    U, V = np.meshgrid(u, v, indexing="ij")                    # [n_major, n_minor]
    x = (major + minor*np.cos(V)) * np.cos(U)
    y = (major + minor*np.cos(V)) * np.sin(U)
    z = minor * np.sin(V)
    verts = np.stack([x, y, z], axis=-1).reshape(-1, 3)
    faces = []
    for i in range(n_major):
        i2 = (i + 1) % n_major
        for j in range(n_minor):
            j2 = (j + 1) % n_minor
            a, b, c, d = i*n_minor + j, i2*n_minor + j, i2*n_minor + j2, i*n_minor + j2
            faces += [[a, b, c], [a, c, d]]
    return trimesh.Trimesh(vertices=verts, faces=np.array(faces), process=False)   # API: trimesh.Trimesh

def _log_open_question(entry: str):
    oq_path = os.path.join(os.path.dirname(__file__), "..", "..", "OPEN_QUESTIONS.md")
    oq_path = os.path.abspath(oq_path)
    if os.path.exists(oq_path):
        with open(oq_path, "r") as f:
            existing = f.read()
        if entry in existing:
            return
    with open(oq_path, "a") as f:
        f.write(f"- {entry}\n")

def build_cube():
    return trimesh.creation.box(extents=[3.0, 3.0, 3.0])

def build_sphere():
    return trimesh.creation.icosphere(subdivisions=4, radius=1.6)

def build_cylinder():
    return trimesh.creation.cylinder(radius=1.3, height=3.5, sections=48)

def build_cone():
    return trimesh.creation.cone(radius=1.6, height=3.5, sections=48)

def build_pyramid():
    return trimesh.creation.cone(radius=2.0, height=3.0, sections=4)

def build_box():
    return trimesh.creation.box(extents=[4.5, 2.5, 1.5])

def build_capsule():
    return trimesh.creation.capsule(height=2.5, radius=1.2)

def build_torus():
    return make_torus(major=1.4, minor=0.5)

MUG_CAVITY_MISSING = False

def build_mug():
    global MUG_CAVITY_MISSING
    try:
        wall = trimesh.creation.annulus(r_min=1.35, r_max=1.6, height=3.5, sections=48)
    except Exception as e:
        MUG_CAVITY_MISSING = True
        _log_open_question(
            f"[meshes.py] trimesh.creation.annulus failed ({type(e).__name__}: {e}, trimesh={trimesh.__version__}); "
            f"applied spec 03 §2 fallback: solid cylinder(r=1.6, h=3.5) for mug wall (mug cavity missing)."
        )
        wall = trimesh.creation.cylinder(radius=1.6, height=3.5, sections=48)
    floor = trimesh.creation.cylinder(radius=1.6, height=0.3, sections=48)
    floor.apply_translation([0.0, 0.0, -1.6])
    handle = make_torus(major=0.8, minor=0.2)
    rot = trimesh.transformations.rotation_matrix(np.pi / 2, [1.0, 0.0, 0.0])
    handle.apply_transform(rot)
    handle.apply_translation([2.4, 0.0, 0.0])
    return trimesh.util.concatenate([wall, floor, handle])

def build_bottle():
    body = trimesh.creation.cylinder(radius=1.5, height=3.5, sections=48)
    neck = trimesh.creation.cylinder(radius=0.6, height=1.5, sections=48)
    neck.apply_translation([0.0, 0.0, 2.5])
    return trimesh.util.concatenate([body, neck])

BUILDERS = {
    "cube": build_cube,
    "sphere": build_sphere,
    "cylinder": build_cylinder,
    "cone": build_cone,
    "mug": build_mug,
    "bottle": build_bottle,
    "box": build_box,
    "pyramid": build_pyramid,
    "torus": build_torus,
    "capsule": build_capsule,
}

class MeshBank:
    def __init__(self, cfg):
        self.cfg = cfg
        self.classes = list(cfg.objects.classes)
        self.dir = ensure_dir(cfg.paths.mesh_dir)
        self._verts = {}

    def build_all(self):
        for name in self.classes:
            mesh = BUILDERS[name]()                       # BUILDERS: dict class -> function from table in §2
            mesh.apply_translation(-mesh.bounds.mean(axis=0))
            path = os.path.join(self.dir, f"{name}.obj")
            mesh.export(path)                              # API: Trimesh.export (file type from extension)
            # IMPORTANT: re-read exactly what PyBullet will load
            back = trimesh.load(path, process=False, force="mesh")   # API: trimesh.load
            np.save(os.path.join(self.dir, f"{name}_vertices.npy"), np.asarray(back.vertices, dtype=np.float64))

    def obj_path(self, name): return os.path.join(self.dir, f"{name}.obj")

    def vertices(self, name):
        if name not in self._verts:
            self._verts[name] = np.load(os.path.join(self.dir, f"{name}_vertices.npy"))
        return self._verts[name]                           # [V,3], unscaled, cm

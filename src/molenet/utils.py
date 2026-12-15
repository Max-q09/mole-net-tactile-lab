import os, json, random, time
import numpy as np

def set_seed(seed: int):
    import torch
    random.seed(seed); np.random.seed(seed); torch.manual_seed(seed)   # API: torch.manual_seed

def make_rng(seed: int):
    return np.random.default_rng(seed)                                  # API: numpy Generator

def ensure_dir(path): os.makedirs(path, exist_ok=True); return path

def save_json(obj, path):
    ensure_dir(os.path.dirname(path) or ".")
    with open(path, "w") as f:
        json.dump(obj, f, indent=2, default=_json_default)

def load_json(path):
    with open(path, "r") as f:
        return json.load(f)

def _json_default(o):
    if isinstance(o, (np.integer,)):  return int(o)
    if isinstance(o, (np.floating,)): return float(o)
    if isinstance(o, np.ndarray):     return o.tolist()
    raise TypeError(type(o))

class Timer:
    def __enter__(self): self.t0 = time.perf_counter(); return self
    def __exit__(self, *a): self.dt = time.perf_counter() - self.t0

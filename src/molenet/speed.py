import time
import platform
import numpy as np
import torch
from molenet.utils import make_rng, save_json
from molenet.models import build_model

def run_speed_test(cfg, layouts_for_test: dict):
    """layouts_for_test: {"uniform_80": (Layout, model_path), "mole_80": (...), "mole_pruned_N": (...)} - CNN models only."""
    out = {}
    torch.set_num_threads(cfg.speed.threads)
    rng = make_rng(cfg.seed + 99)
    for tag, (layout, path) in layouts_for_test.items():
        model = build_model("cnn", cfg); model.load_state_dict(torch.load(path)); model.eval()   # API: torch.load
        vec = rng.uniform(0, 1, size=layout.n_taxels).astype(np.float32)       # raw sensor reading vector
        def end_to_end(vec):
            grid = layout.vector_to_grid(vec)                                  # raw vector -> [22,10]
            x = np.stack([grid, layout.mask.astype(np.float32)])[None]         # [1,2,22,10]
            with torch.no_grad(): logits = model(torch.from_numpy(x))
            return int(logits.argmax(1).item())
        x_model = torch.from_numpy(np.stack([layout.vector_to_grid(vec), layout.mask.astype(np.float32)])[None])
        def model_only():
            with torch.no_grad(): return int(model(x_model).argmax(1).item())
        res = {}
        for nm, fn, arg in [("model_only", model_only, None), ("end_to_end", end_to_end, vec)]:
            for _ in range(cfg.speed.warmup): fn(arg) if arg is not None else fn()
            ts = []
            for _ in range(cfg.speed.iterations):
                t0 = time.perf_counter(); (fn(arg) if arg is not None else fn()); ts.append((time.perf_counter()-t0)*1000)
            ts = np.array(ts)
            res[nm] = dict(mean_ms=float(ts.mean()), median_ms=float(np.median(ts)), p95_ms=float(np.percentile(ts, 95)),
                           p99_ms=float(np.percentile(ts, 99)), max_ms=float(ts.max()))
        res["pass_under_budget"] = bool(res["end_to_end"]["p95_ms"] < cfg.speed.budget_ms)
        out[tag] = res
    out["_meta"] = dict(platform=platform.platform(), processor=platform.processor(), python=platform.python_version(),
                        torch=torch.__version__, threads=cfg.speed.threads, budget_ms=cfg.speed.budget_ms,
                        scope="excludes physics simulation; measures raw taxel vector -> class label")
    save_json(out, f"{cfg.paths.results_dir}/speed.json"); return out

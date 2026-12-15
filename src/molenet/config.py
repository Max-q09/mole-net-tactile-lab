import copy, yaml

class Cfg(dict):
    """dict with attribute access, recursive."""
    __getattr__ = dict.get
    def __setattr__(self, k, v): self[k] = v

def _wrap(x):
    if isinstance(x, dict):  return Cfg({k: _wrap(v) for k, v in x.items()})
    if isinstance(x, list):  return [_wrap(v) for v in x]
    return x

def load_config(path="config.yaml", smoke=False) -> Cfg:
    with open(path, "r") as f:
        raw = yaml.safe_load(f)                            # API: yaml.safe_load
    raw = copy.deepcopy(raw)
    if smoke:
        s = raw["smoke"]
        raw["sim"]["touches_per_class"]       = s["touches_per_class"]
        raw["train"]["max_epochs"]            = s["max_epochs"]
        raw["train"]["seeds"]                 = s["seeds"]
        raw["train"]["max_minutes_per_model"] = s["max_minutes_per_model"]
        raw["objects"]["scale_variants"]      = s["scale_variants"]
        raw["speed"]["iterations"]            = s["speed_iterations"]
        raw["speed"]["warmup"]                = s["speed_warmup"]
        # in smoke mode all outputs go under results_smoke / data_smoke so a full run is never overwritten
        raw["paths"] = {k: v.replace("results", "results_smoke").replace("data/", "data_smoke/")
                        for k, v in raw["paths"].items()}
    cfg = _wrap(raw)
    validate_config(cfg)
    return cfg

def validate_config(cfg):
    assert cfg.array.n_rays == 2 * cfg.array.rays_per_side
    assert len(cfg.array.mole.central_rows) == 2
    mole_total = 2 * cfg.array.mole.central_taxels + (cfg.array.n_rays - 2) * cfg.array.mole.outer_taxels
    assert mole_total == cfg.array.uniform.total_taxels, "layouts must have equal taxel budget (D1/D11)"
    assert cfg.array.mole.central_taxels <= cfg.array.n_cols
    assert abs(sum(cfg.data.split.values()) - 1.0) < 1e-9
    assert cfg.pruning.schedule[0] == mole_total
    assert cfg.pruning.schedule == sorted(cfg.pruning.schedule, reverse=True)
    assert cfg.sim.contact_fractions[0] == 1.0
    assert cfg.train.max_models == 3
    assert cfg.objects.source in ("procedural", "ycb")
    if cfg.objects.source == "ycb":
        raise NotImplementedError("YCB source is intentionally not implemented (decision D7)")

import os
import pytest
from molenet.config import load_config, validate_config

CONFIG_PATH = os.path.join(os.path.dirname(__file__), "..", "config.yaml")

def test_load_and_validate_config():
    cfg = load_config(CONFIG_PATH, smoke=False)
    assert cfg.seed == 42
    assert cfg.sim.touches_per_class == 1500
    assert cfg.train.max_models == 3
    assert cfg.paths.data_dir == "data/touch"
    assert cfg.paths.results_dir == "results"

def test_smoke_overrides():
    cfg = load_config(CONFIG_PATH, smoke=True)
    assert cfg.sim.touches_per_class == 100
    assert cfg.train.max_epochs == 5
    assert cfg.train.seeds == [0]
    assert cfg.train.max_minutes_per_model == 2
    assert cfg.train.max_models == 3
    assert cfg.objects.scale_variants == [1.0]
    assert cfg.speed.iterations == 50
    assert cfg.speed.warmup == 5
    for k, v in cfg.paths.items():
        assert "data_smoke/" in v or "results_smoke" in v

def test_mismatch_taxel_budget_raises():
    cfg = load_config(CONFIG_PATH, smoke=False)
    cfg.array.mole.central_taxels = 9
    with pytest.raises(AssertionError):
        validate_config(cfg)

def test_ycb_source_raises_not_implemented():
    cfg = load_config(CONFIG_PATH, smoke=False)
    cfg.objects.source = "ycb"
    with pytest.raises(NotImplementedError):
        validate_config(cfg)

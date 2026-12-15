import os
import numpy as np
import pytest
import torch
import torch.nn as nn
from molenet.config import load_config
from molenet.models import build_model
from molenet.train import train_model, evaluate, apply_taxel_dropout

CONFIG_PATH = os.path.join(os.path.dirname(__file__), "..", "config.yaml")

def test_models_and_training(tmp_path):
    cfg = load_config(CONFIG_PATH, smoke=True)
    cfg.paths.models_dir = str(tmp_path / "models")
    n_classes = len(cfg.objects.classes)

    # 1. CNN forward on [4,2,22,10] returns [4,8]; classifier first Linear in_features == channels[2]*10 (320)
    cnn = build_model("cnn", cfg)
    x = torch.zeros((4, 2, 22, 10), dtype=torch.float32)
    out_cnn = cnn(x)
    assert out_cnn.shape == (4, n_classes)
    linear_layers = [m for m in cnn.classifier if isinstance(m, nn.Linear)]
    assert linear_layers[0].in_features == cfg.models.cnn.channels[2] * 10
    assert linear_layers[0].in_features == 640

    # 2. apply_taxel_dropout: ch1 subset of input ch1, ch0 zero wherever ch1 is zero, keeps ~10%-100% on average
    xb = torch.zeros((64, 2, 22, 10), dtype=torch.float32)
    xb[:, 1, :10, :8] = 1.0
    xb[:, 0] = xb[:, 1] * 0.75
    gen = torch.Generator(); gen.manual_seed(42)
    xd = apply_taxel_dropout(xb, gen)
    assert (xd[:, 1] <= xb[:, 1]).all()
    assert (xd[:, 0][xd[:, 1] == 0] == 0.0).all()
    keep_frac = float(xd[:, 1].sum() / xb[:, 1].sum())
    assert 0.1 <= keep_frac <= 1.0

    # 3. train_model on a tiny synthetic separable dataset reaches val accuracy >= 0.95 within 5 epochs
    n_per_class = 30
    M_tr = n_classes * n_per_class
    Xtr = np.zeros((M_tr, 2, 22, 10), dtype=np.float32)
    Xtr[:, 1, :, :] = 1.0
    ytr = np.zeros(M_tr, dtype=np.int64)
    for c in range(n_classes):
        idx = slice(c * n_per_class, (c + 1) * n_per_class)
        Xtr[idx, 0, c, c] = 1.0
        ytr[idx] = c

    Xva = Xtr.copy()
    yva = ytr.copy()

    cfg.train.max_epochs = 5
    cfg.train.batch_size = 32
    cfg.train.lr = 0.005
    model1, info1 = train_model("mole_cnn", Xtr, ytr, Xva, yva, cfg, seed=0, taxel_dropout=False)
    assert info1["best_val_acc"] >= 0.95
    assert os.path.exists(os.path.join(cfg.paths.models_dir, "mole_cnn.pt"))

    # 4. Disallowed tag raises RuntimeError
    with pytest.raises(RuntimeError):
        train_model("some_other_tag", Xtr, ytr, Xva, yva, cfg, seed=0, taxel_dropout=False)

    # 5. evaluate returns keys acc_all, acc_c0, acc_c1, acc_c2, confusion; confusion sums to M
    contact = np.tile(np.array([0, 1, 2], dtype=np.int64), M_tr // 3)
    ev = evaluate(model1, Xva, yva, contact, n_classes)
    for k in ("acc_all", "acc_c0", "acc_c1", "acc_c2", "confusion"):
        assert k in ev
    assert ev["confusion"].shape == (n_classes, n_classes)
    assert int(ev["confusion"].sum()) == M_tr

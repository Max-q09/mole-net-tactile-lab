import os
import time
import numpy as np
import torch
import torch.nn as nn
from molenet.utils import set_seed, ensure_dir
from molenet.models import build_model

ALLOWED_TAGS = {"uniform_cnn", "mole_cnn", "mole_pruned_cnn"}

def apply_taxel_dropout(xb, gen):
    """xb: float32 tensor [B,2,22,10] (ch0 values, ch1 mask). Returns a new tensor.
    Each sample keeps each existing taxel with probability p ~ U(0.35, 1.0)."""
    B = xb.shape[0]
    p = 0.35 + 0.65 * torch.rand(B, 1, 1, generator=gen)           # API: torch.rand(size, generator=)
    keep = (torch.rand(B, xb.shape[2], xb.shape[3], generator=gen) < p).float() * xb[:, 1]
    out = xb.clone()
    out[:, 0] = xb[:, 0] * keep
    out[:, 1] = keep
    return out

def train_model(tag, Xtr, ytr, Xva, yva, cfg, seed, taxel_dropout):
    if tag not in ALLOWED_TAGS: raise RuntimeError(f"model budget: tag {tag!r} not allowed")
    set_seed(seed); torch.set_num_threads(cfg.train.num_threads)
    ensure_dir(cfg.paths.models_dir)
    model = build_model("cnn", cfg)
    opt = torch.optim.Adam(model.parameters(), lr=cfg.train.lr, weight_decay=cfg.train.weight_decay)
    loss_fn = nn.CrossEntropyLoss()
    ds = torch.utils.data.TensorDataset(torch.from_numpy(Xtr), torch.from_numpy(ytr))
    g = torch.Generator(); g.manual_seed(seed)
    gen = torch.Generator(); gen.manual_seed(seed + 1000)
    dl = torch.utils.data.DataLoader(ds, batch_size=cfg.train.batch_size, shuffle=True, generator=g, num_workers=0)
    t_start = time.perf_counter(); best_acc, best_state, bad, hist = -1.0, None, 0, []
    for epoch in range(cfg.train.max_epochs):
        model.train(); tot = 0.0
        for xb, yb in dl:
            if taxel_dropout: xb = apply_taxel_dropout(xb, gen)
            opt.zero_grad(); loss = loss_fn(model(xb), yb); loss.backward(); opt.step(); tot += loss.item() * len(xb)
        val_acc = accuracy(predict(model, Xva), yva)
        elapsed_min = (time.perf_counter() - t_start) / 60.0
        hist.append(dict(epoch=epoch, train_loss=tot/len(ds), val_acc=val_acc, elapsed_min=elapsed_min))
        print(f"[{tag}] epoch {epoch} loss {tot/len(ds):.4f} val_acc {val_acc:.4f} elapsed {elapsed_min:.2f} min")
        if val_acc > best_acc + 1e-9:
            best_acc, bad = val_acc, 0; best_state = {k: v.clone() for k, v in model.state_dict().items()}
        else:
            bad += 1
            if bad >= cfg.train.patience: break
        if elapsed_min >= cfg.train.max_minutes_per_model: break        # wall-clock cap
    model.load_state_dict(best_state); model.eval()
    torch.save(model.state_dict(), os.path.join(cfg.paths.models_dir, f"{tag}.pt"))
    total_min = (time.perf_counter() - t_start) / 60.0
    print(f"[{tag}] finished: {len(hist)} epochs in {total_min:.2f} min (best_val_acc={best_acc:.4f})")
    return model, dict(history=hist, best_val_acc=best_acc, minutes=total_min, epochs=len(hist))

@torch.no_grad()
def predict(model, X, batch=1024):
    """Returns int64 predicted labels [M]."""
    model.eval(); out = []
    for i in range(0, len(X), batch):
        out.append(model(torch.from_numpy(X[i:i+batch])).argmax(1).numpy())
    return np.concatenate(out)

def accuracy(pred, y): return float((pred == y).mean())

def evaluate(model, X, y, contact, n_classes):
    """-> dict(acc_all, acc_c0, acc_c1, acc_c2, confusion [n_classes,n_classes] counts)."""
    pred = predict(model, X)
    out = dict(acc_all=accuracy(pred, y))
    for v in np.unique(contact): out[f"acc_c{int(v)}"] = accuracy(pred[contact == v], y[contact == v])
    from sklearn.metrics import confusion_matrix                             # API: sklearn.metrics.confusion_matrix
    out["confusion"] = confusion_matrix(y, pred, labels=list(range(n_classes)))
    return out

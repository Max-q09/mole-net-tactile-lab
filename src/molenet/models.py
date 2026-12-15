import torch
import torch.nn as nn

class CNN(nn.Module):
    def __init__(self, n_classes, channels=(8, 16, 32), fc_hidden=64, dropout=0.3):
        super().__init__()
        c1, c2, c3 = channels
        self.features = nn.Sequential(
            nn.Conv2d(2, c1, 3, padding=1), nn.BatchNorm2d(c1), nn.ReLU(),
            nn.Conv2d(c1, c2, 3, padding=1), nn.BatchNorm2d(c2), nn.ReLU(),
            nn.MaxPool2d(2),
            nn.Conv2d(c2, c3, 3, padding=1), nn.BatchNorm2d(c3), nn.ReLU(),
            nn.MaxPool2d(2),
        )
        self.classifier = nn.Sequential(
            nn.Flatten(), nn.Linear(c3 * 5 * 2, fc_hidden), nn.ReLU(), nn.Dropout(dropout),
            nn.Linear(fc_hidden, n_classes))
    def forward(self, x): return self.classifier(self.features(x))

def build_model(name, cfg):
    if name != "cnn":
        raise ValueError(f"Only 'cnn' is supported in the lite build, got {name!r}")
    n = len(cfg.objects.classes)
    return CNN(n, tuple(cfg.models.cnn.channels), cfg.models.cnn.fc_hidden, cfg.models.cnn.dropout)

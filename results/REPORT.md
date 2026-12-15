# Mole-Net Experimental Report (Lite Revision)

## 1. Summary

- **Selected minimal sensor count**: **60 taxels** (layout `mole_pruned_60`)
- **Full Mole CNN (80 taxels) 100% contact test accuracy**: 0.9983 (single seed, no confidence interval)
- **Max end-to-end p95 inference latency**: 1.530 ms (budget: 100 ms)

### Soft-Target Check (Informational Only)

| target                               | value    | met?   |
|:-------------------------------------|:---------|:-------|
| cnn_full_mole_acc_c100_min (>= 0.85) | 0.9983   | Yes    |
| latency_p95_ms_max (<= 100.0 ms)     | 1.530 ms | Yes    |

### Sanity Check Warnings

- `WARNING: CNN accuracy at 100% contact on full mole layout (0.9983) < 2 * chance (1.0000)`

## 2. Setup

- **Classes (2)**: `['cube', 'sphere']`
- **Scale variants**: `[0.9, 1.0, 1.1]`
- **Orientation mode**: `tilted` (max tilt `45` deg)
- **Taxel counts per layout**: mole = **80**, uniform = **80** (80 / 80)
- **Dataset size**: 4000 base touches × 3 contact variants (`[1.0, 0.5, 0.2]`) = **12000 total samples**
- **Split sizes (touches)**: train = 2800, val = 600, test = 600 (rows: train = 8400, val = 1800, test = 1800)
- **Seeds**: data seed = `42`, training seed = `[0]` (single seed, no confidence interval)
- **Models trained**: **3** (limit `3`):
  - `uniform_cnn`: 40 epochs in 1.72 min (best val acc = 0.9833)
  - `mole_cnn`: 40 epochs in 1.41 min (best val acc = 0.9828)
  - `mole_pruned_cnn`: 40 epochs in 1.46 min (best val acc = 0.9606)
- **Pruning method & schedule**: `anova` (**inference-only estimate** on `mole_cnn` without per-step retraining, confirmed by `mole_pruned_cnn` retrain when N < 80), schedule `[80, 60, 40, 20, 10]`, tolerance = `5.0` points
- **Software versions**: Python `3.13.7`, NumPy `2.3.5`, SciPy `1.17.1`, PyTorch `2.12.1+cu126`, scikit-learn `1.9.1`, trimesh `5.2.2`

## 3. Experiments 1 & 2 — Layout Comparison across Contact Levels (single seed, no confidence interval)

| config     |   n_taxels | contact_label   |   accuracy |
|:-----------|-----------:|:----------------|-----------:|
| uniform_80 |         80 | 100%            |     1      |
| uniform_80 |         80 | 50%             |     0.9933 |
| uniform_80 |         80 | 20%             |     0.9433 |
| uniform_80 |         80 | Pooled (all)    |     0.9789 |
| mole_80    |         80 | 100%            |     0.9983 |
| mole_80    |         80 | 50%             |     0.9983 |
| mole_80    |         80 | 20%             |     0.955  |
| mole_80    |         80 | Pooled (all)    |     0.9839 |

- At 100% contact (CNN): uniform_80 (1.0000) is higher than mole_80 (0.9983).
- At 50% contact (CNN): mole_80 (0.9983) is higher than uniform_80 (0.9933).
- At 20% contact (CNN): mole_80 (0.9550) is higher than uniform_80 (0.9433).

- Figures: [figures/fig_layouts.png](figures/fig_layouts.png), [figures/sample_touches.png](figures/sample_touches.png), [figures/fig_acc_vs_contact.png](figures/fig_acc_vs_contact.png)

## 4. Experiment 3 — Sensor Pruning Curve (Inference-Only Estimate)

|   step |   n_taxels |   val_acc |   test_acc |   test_acc_c100 |   test_acc_c50 |   test_acc_c20 |   reference_val_acc | passed   | method               |
|-------:|-----------:|----------:|-----------:|----------------:|---------------:|---------------:|--------------------:|:---------|:---------------------|
|      0 |         80 |  0.982778 |   0.983889 |        0.998333 |       0.998333 |       0.955    |            0.982778 | True     | anova_inference_only |
|      1 |         60 |  0.948889 |   0.947222 |        0.995    |       0.973333 |       0.873333 |            0.982778 | True     | anova_inference_only |
|      2 |         40 |  0.888889 |   0.907222 |        0.966667 |       0.921667 |       0.833333 |            0.982778 | False    | anova_inference_only |

- **Selected mask**: `n_taxels = 60`, active taxel IDs = `[0, 1, 3, 4, 6, 7, 9, 10, 12, 13, 15, 16, 18, 19, 21, 22, 23, 24, 25, 26, 27, 28, 29, 30, 31, 32, 33, 34, 35, 36, 37, 38, 39, 40, 41, 42, 43, 44, 45, 46, 47, 48, 50, 51, 53, 54, 56, 57, 59, 60, 62, 63, 65, 66, 68, 69, 71, 72, 74, 75]`
- Figures: [figures/fig_pruning_curve.png](figures/fig_pruning_curve.png), [figures/fig_taxel_importance.png](figures/fig_taxel_importance.png)

## 5. Experiment 4 — Inference Speed Benchmark

- **Hardware / Platform**: `Windows-11-10.0.26300-SP0` | Processor: `Intel64 Family 6 Model 140 Stepping 1, GenuineIntel` | Threads: `1` | Budget: `100 ms`
- **Scope**: excludes physics simulation; measures raw taxel vector -> class label

| config         |   model_only_p95_ms |   end_to_end_mean_ms |   end_to_end_median_ms |   end_to_end_p95_ms |   end_to_end_p99_ms |   end_to_end_max_ms | pass_under_budget   |
|:---------------|--------------------:|---------------------:|-----------------------:|--------------------:|--------------------:|--------------------:|:--------------------|
| uniform_80     |               0.692 |                0.738 |                  0.679 |               1.319 |               1.598 |               1.951 | PASS                |
| mole_80        |               0.96  |                3.458 |                  0.517 |               1.028 |               1.801 |             856.985 | PASS                |
| mole_pruned_60 |               0.947 |                0.735 |                  0.567 |               1.53  |               2.039 |               2.694 | PASS                |

- Figure: [figures/fig_speed.png](figures/fig_speed.png)

## 6. Experiment 5 — Final Comparison (Uniform vs. Mole-like vs. Pruned; single seed, no confidence interval)

| config         |   n_taxels | contact_label   |   accuracy |
|:---------------|-----------:|:----------------|-----------:|
| uniform_80     |         80 | 100%            |     1      |
| uniform_80     |         80 | 50%             |     0.9933 |
| uniform_80     |         80 | 20%             |     0.9433 |
| uniform_80     |         80 | Pooled (all)    |     0.9789 |
| mole_80        |         80 | 100%            |     0.9983 |
| mole_80        |         80 | 50%             |     0.9983 |
| mole_80        |         80 | 20%             |     0.955  |
| mole_80        |         80 | Pooled (all)    |     0.9839 |
| mole_pruned_60 |         60 | 100%            |     0.9967 |
| mole_pruned_60 |         60 | 50%             |     0.9883 |
| mole_pruned_60 |         60 | 20%             |     0.9133 |
| mole_pruned_60 |         60 | Pooled (all)    |     0.9661 |

- Figure: [figures/fig_final_comparison.png](figures/fig_final_comparison.png)

## 7. Confusion Matrices

- Figures: [figures/fig_confusion_uniform_cnn.png](figures/fig_confusion_uniform_cnn.png), [figures/fig_confusion_mole_cnn.png](figures/fig_confusion_mole_cnn.png)
- **Three most-confused class pairs (true → predicted: count)**:
  - **Uniform CNN**: `cube → sphere` (28), `sphere → cube` (10), `none → none` (0)
  - **Mole CNN**: `cube → sphere` (25), `sphere → cube` (4), `none → none` (0)

## 8. Limitations

> The simulator treats objects and rays as rigid, so it cannot capture real soft bending. Results show the layout idea works, not that a physical sensor would match exactly. Accuracy targets in this project are starting guesses and should be adjusted after the first run.

## 9. Artefacts List

- `data/touch/mole.npz`
- `data/touch/uniform.npz`
- `data/touch/mole_taxels.csv`
- `data/touch/uniform_taxels.csv`
- `data/touch/splits.json`
- `data/touch/meta.json`
- `results/layout_comparison.csv`
- `results/final_comparison.csv`
- `results/speed.json`
- `results/REPORT.md`
- `results/confusion_uniform_cnn.npy`
- `results/confusion_mole_cnn.npy`
- `results/pruning/pruning_curve.csv`
- `results/pruning/selected_mask.json`
- `results/pruning/taxel_importance_anova.csv`
- `results/figures/fig_layouts.png`
- `results/figures/sample_touches.png`
- `results/figures/fig_acc_vs_contact.png`
- `results/figures/fig_confusion_uniform_cnn.png`
- `results/figures/fig_confusion_mole_cnn.png`
- `results/figures/fig_pruning_curve.png`
- `results/figures/fig_taxel_importance.png`
- `results/figures/fig_final_comparison.png`
- `results/figures/fig_speed.png`

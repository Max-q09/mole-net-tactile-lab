# Mole-Net — Bio-Inspired Tactile Sensor Array & Lab

**Mole-Net** is a software simulation and interactive web lab inspired by the star-nosed mole (*Condylura cristata*). Instead of spreading touch sensors evenly, Mole-Net concentrates sensors into a high-density central "tactile fovea" (2 central rays × 10 taxels) surrounded by sparser outer rays (20 rays × 3 taxels), and tests how well compact CNNs classify 3D objects (`cube`, `sphere`) under partial, off-center contact—and how many sensors can be pruned without losing accuracy.

## Highlights
- **Physics Touch Simulator**: Static PyBullet ray-casting (`DIRECT` mode) across 80-taxel `uniform` and `mole` layouts at 100%, 50%, and 20% contact arcs.
- **Compact CPU CNNs**: Trains at most 3 models (`uniform_cnn`, `mole_cnn` with taxel dropout, and `mole_pruned_cnn`) in ~1–2 minutes each on CPU.
- **Inference-Only Sensor Pruning**: ANOVA F-score ranking prunes 80 → 60 sensors within a 5-point validation tolerance while maintaining **99.7%** full-contact accuracy and **~1 ms** p95 inference latency.
- **Interactive Web UI ("Mole-Net Lab")**: FastAPI + React/TypeScript app with live Touch Lab, Sensor Layouts, Pruning Studio, Results, Method, and Bio-Inspiration (including a real, four-frame prey-capture photo sequence and conceptual wrap schematics).

---

## Quick Start (Run on Your System)

### Prerequisites
- **Python 3.10–3.13**
- **Node.js 18+** (with `npm`)

### 1. Clone & Install Dependencies
```bash
git clone https://github.com/Max-q09/mole-net-tactile-lab.git
cd mole-net-tactile-lab

# Python dependencies
pip install -r requirements.txt

# Frontend dependencies & production build
cd ui/frontend
npm install
npm run build
cd ../..
```

### 2. Prepare Simulation Data
Pre-trained models and results for `cube` vs `sphere` are included in `results/`, but generated meshes and touch datasets are not tracked. On a fresh clone, generate them before launching the live Touch Lab and Pruning Studio, using the existing models:

```bash
# Linux / macOS
PYTHONPATH=src python -m molenet.cli build-meshes
PYTHONPATH=src python -m molenet.cli generate-data

# Windows CMD
set PYTHONPATH=src
python -m molenet.cli build-meshes
python -m molenet.cli generate-data
```

To regenerate all artefacts and retrain from scratch:
```bash
# Windows CMD
set PYTHONPATH=src
python -m molenet.cli all

# Linux / macOS
PYTHONPATH=src python -m molenet.cli all
```
*(Use `--smoke` for a fast ~30s smoke run writing to `data_smoke/` and `results_smoke/`.)*

### 3. Launch the Web App
**Windows CMD:**
```bat
set PYTHONPATH=src;.
python -m uvicorn ui.backend.app:create_app --factory --port 8000
```

**Linux / macOS:**
```bash
PYTHONPATH=src:. python -m uvicorn ui.backend.app:create_app --factory --port 8000
```

Open **http://localhost:8000** in your browser.

---

## Running Tests
```bash
# ML pipeline tests
pytest tests -q

# Pose-invariance check (1,500 cube/sphere combinations)
python test.py

# Generate separate smoke artefacts before backend / end-to-end tests (Linux/macOS)
PYTHONPATH=src python -m molenet.cli all --smoke
PYTHONPATH=src:. MOLENET_SMOKE=1 pytest ui/backend/tests -q

# Frontend build, token check & unit tests
cd ui/frontend && npm run build && npm test
```

## Biological Photo Attribution
The real star-nosed mole photographs on Bio-Inspiration are extracted from supplementary Movie S1, clip 1 of Catania & Braun (2026), [Of Moles and Men: The Evolution and Design of Soft Tissue Forceps](https://doi.org/10.1159/000551541). © 2026 K. C. Catania & C. B. Braun; cropped and annotated, [CC BY-NC 4.0](https://creativecommons.org/licenses/by-nc/4.0/) (noncommercial use only). See the [asset provenance](ui/frontend/src/assets/tactile/PHOTO_SOURCE.md) for frame details. The photos show actual sensing and grasping; the cube/sphere illustrations are conceptual, not animal footage.

## Limitation
> The simulator treats objects and rays as rigid, so it cannot capture real soft bending. Results show the layout idea works, not that a physical sensor would match exactly. Accuracy targets in this project are starting guesses and should be adjusted after the first run.

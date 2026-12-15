"""Exhaustive pose-invariance test for cube vs sphere across pitch, roll, yaw, and offset."""
import os
import sys
import itertools

sys.path.insert(0, os.path.join(os.path.dirname(__file__), "src"))
sys.path.insert(0, os.path.dirname(__file__))

from fastapi.testclient import TestClient
from ui.backend.app import create_app


def run_pose_invariance_check():
    os.environ.pop("MOLENET_SMOKE", None)
    pitches = [-45.0, -25.0, 0.0, 25.0, 45.0]
    rolls = [-45.0, -25.0, 0.0, 25.0, 45.0]
    offsets = [(0.0, 0.0), (0.4, 0.0), (-0.4, 0.4), (0.0, -0.5), (0.6, 0.3)]
    yaws = [0.0, 45.0]

    failures = []
    total = 0

    with TestClient(create_app()) as client:
        meta = client.get("/api/meta").json()
        available_layouts = [k for k, v in meta["layouts"].items() if v["available"]]
        print(f"Testing classes={meta['classes']}, layouts={available_layouts}")

        for layout in available_layouts:
            layout_total = 0
            layout_correct = 0
            confs = []
            for cls, pitch, roll, (ox, oy), yaw in itertools.product(
                meta["classes"], pitches, rolls, offsets, yaws
            ):
                payload = {
                    "class_name": cls,
                    "layout": layout,
                    "contact_pct": 100,
                    "arc_start": None,
                    "seed": 1,
                    "randomize": False,
                    "scale": 1.0,
                    "yaw_deg": yaw,
                    "pitch_deg": pitch,
                    "roll_deg": roll,
                    "offset_x_cm": ox,
                    "offset_y_cm": oy,
                    "gap_cm": 0.15,
                }
                resp = client.post("/api/touch", json=payload)
                assert resp.status_code == 200, f"HTTP {resp.status_code}: {resp.text}"
                data = resp.json()
                if data["no_contact"]:
                    continue
                layout_total += 1
                total += 1
                pred = data["prediction"]["class_name"]
                conf = data["prediction"]["confidence"]
                confs.append(conf)
                if pred == cls:
                    layout_correct += 1
                else:
                    failures.append(
                        f"layout={layout} true={cls} pred={pred} conf={conf:.3f} "
                        f"yaw={yaw} pitch={pitch} roll={roll} offset=({ox},{oy})"
                    )
            acc = layout_correct / layout_total if layout_total else 0.0
            print(
                f"[{layout}] {layout_correct}/{layout_total} correct ({acc*100:.2f}%), "
                f"confidence range [{min(confs):.3f}, {max(confs):.3f}]"
            )

    if failures:
        print(f"\nFAILURES ({len(failures)} / {total}):")
        for f in failures[:20]:
            print("  " + f)
        sys.exit(1)
    print(f"\nALL {total} POSE COMBINATIONS PREDICTED CORRECTLY!")


if __name__ == "__main__":
    run_pose_invariance_check()

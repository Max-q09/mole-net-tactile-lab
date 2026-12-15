import numpy as np
from scipy.spatial.transform import Rotation
from ui.backend.schemas import ApiError

def build_pose(sim, class_idx: int, scale: float, yaw: float, pitch: float, roll: float, tx: float, ty: float, gap: float):
    matches = [i for i, s in enumerate(sim.scales) if abs(s - scale) < 1e-9]
    if not matches:
        raise ApiError(400, "invalid_input", f"scale {scale} not in scale_variants {sim.scales}")
    si = matches[0]
    R = Rotation.from_euler("zyx", [yaw, pitch, roll], degrees=True)       # API: scipy Rotation.from_euler
    V = sim.bank.vertices(sim.classes[class_idx]) * scale
    tz = gap - R.apply(V)[:, 2].min()
    return dict(scale_idx=si, quat=R.as_quat(), t=np.array([tx, ty, tz], dtype=float), gap=float(gap))

def pose_to_display(sim, pose) -> dict:
    yaw, pitch, roll = Rotation.from_quat(pose["quat"]).as_euler("zyx", degrees=True)
    return dict(
        scale=float(sim.scales[pose["scale_idx"]]),
        yaw_deg=float(yaw % 360.0),
        pitch_deg=float(pitch),
        roll_deg=float(roll),
        offset_x_cm=float(pose["t"][0]),
        offset_y_cm=float(pose["t"][1]),
        gap_cm=float(pose["gap"]),
    )

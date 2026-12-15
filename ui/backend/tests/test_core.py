import os
from fastapi.testclient import TestClient
from ui.backend.app import create_app

def test_core_endpoints(monkeypatch):
    monkeypatch.setenv("MOLENET_SMOKE", "1")
    with TestClient(create_app()) as client:
        # 1. /api/health
        r_h = client.get("/api/health")
        assert r_h.status_code == 200
        h = r_h.json()
        assert h["status"] == "ok"
        assert h["simulator_ready"] is True
        assert h["models"]["uniform_cnn"] is True
        assert h["models"]["mole_cnn"] is True

        # 2. /api/meta
        r_m = client.get("/api/meta")
        assert r_m.status_code == 200
        m = r_m.json()
        assert len(m["classes"]) == 2
        assert m["layouts"]["mole"]["n_taxels"] == 80
        assert m["layouts"]["uniform"]["n_taxels"] == 80
        sel_n = m["selected_n"]
        assert m["layouts"]["pruned"]["available"] == (sel_n is not None and sel_n < 80)
        assert m["pose_limits"]["yaw_deg"] == [0.0, 360.0]
        assert m["pose_limits"]["pitch_deg"] == [-45.0, 45.0]
        assert m["pose_limits"]["roll_deg"] == [-45.0, 45.0]
        assert m["limits"]["max_models"] == 3

        # 3. /api/layouts
        r_l = client.get("/api/layouts")
        assert r_l.status_code == 200
        l = r_l.json()
        assert len(l["uniform"]["taxels"]) == 80
        assert len(l["mole"]["taxels"]) == 80
        assert all(t["importance_f"] is not None for t in l["mole"]["taxels"])
        if sel_n is not None and sel_n < 80:
            assert l["pruned"] is not None
            assert len(l["pruned"]["taxels"]) == sel_n
            mole_ids = {t["id"] for t in l["mole"]["taxels"]}
            pruned_ids = {t["id"] for t in l["pruned"]["taxels"]}
            assert pruned_ids < mole_ids

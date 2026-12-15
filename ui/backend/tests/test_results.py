from fastapi.testclient import TestClient
from ui.backend.app import create_app

def test_results_endpoints(monkeypatch):
    monkeypatch.setenv("MOLENET_SMOKE", "1")
    with TestClient(create_app()) as client:
        # 1. /api/results/final
        r_f = client.get("/api/results/final")
        assert r_f.status_code == 200
        rows = r_f.json()["rows"]
        assert len(rows) >= 8
        for row in rows:
            assert 0.0 <= row["accuracy"] <= 1.0

        # 2. /api/results/summary
        r_s = client.get("/api/results/summary")
        assert r_s.status_code == 200
        s = r_s.json()
        assert s["final_tag"] in {r["config"] for r in rows}
        assert 0.0 <= s["acc_c100"] <= 1.0
        assert 0.0 <= s["acc_c50"] <= 1.0
        assert 0.0 <= s["acc_c20"] <= 1.0

        # 3. /api/results/confusion/mole & uniform
        r_cm = client.get("/api/results/confusion/mole")
        assert r_cm.status_code == 200
        cm = r_cm.json()
        n_cls = len(cm["classes"])
        assert n_cls == 2
        assert len(cm["matrix"]) == n_cls
        assert all(len(row) == n_cls for row in cm["matrix"])
        assert sum(sum(row) for row in cm["matrix"]) > 0

        r_bad = client.get("/api/results/confusion/invalid")
        assert r_bad.status_code == 400
        assert r_bad.json()["error"]["code"] == "invalid_input"

        # 4. /api/results/speed
        r_sp = client.get("/api/results/speed")
        assert r_sp.status_code == 200
        assert "_meta" in r_sp.json()

        # 5. /api/report
        r_rep = client.get("/api/report")
        assert r_rep.status_code == 200
        assert "Mole-Net Experimental Report" in r_rep.text

from fastapi.testclient import TestClient
from ui.backend.app import create_app

def test_pruning_endpoints(monkeypatch):
    monkeypatch.setenv("MOLENET_SMOKE", "1")
    with TestClient(create_app()) as client:
        # 1. /api/pruning/curve
        r_c = client.get("/api/pruning/curve")
        assert r_c.status_code == 200
        curve = r_c.json()
        assert len(curve["rows"]) >= 1
        step0 = curve["rows"][0]
        assert step0["n_taxels"] == 80

        # 2. /api/pruning/eval?n=80 matches step 0 val_acc within 1e-9
        r_80 = client.get("/api/pruning/eval?n=80")
        assert r_80.status_code == 200
        e80 = r_80.json()
        assert abs(e80["val_acc"] - step0["val_acc"]) < 1e-9
        assert len(e80["active_ids"]) == 80

        # 3. Repeated call hits cache and returns identical values
        r_80_again = client.get("/api/pruning/eval?n=80")
        assert r_80_again.status_code == 200
        assert r_80_again.json() == e80

        # 4. Out-of-range n=9 and n=81 => 400
        assert client.get("/api/pruning/eval?n=9").status_code == 400
        assert client.get("/api/pruning/eval?n=81").status_code == 400

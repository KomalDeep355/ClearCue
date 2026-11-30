from fastapi.testclient import TestClient

from app.main import app

client = TestClient(app)


def test_health_and_policies():
    assert client.get("/api/health").json()["ok"] is True
    ids = [p["id"] for p in client.get("/api/policies").json()]
    assert "acme-notes-sample" in ids


def test_gaps_flag_missing_ai_training():
    gaps = {g["id"]: g for g in client.get("/api/gaps/acme-notes-sample").json()}
    assert gaps["ai_training"]["status"] == "not_found"
    assert gaps["retention"]["status"] == "mentioned"


def test_unknown_policy():
    r = client.post("/api/ask", json={"question": "does it sell data?", "policy_id": "nope"})
    assert r.status_code == 404

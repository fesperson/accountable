from fastapi.testclient import TestClient


def test_health(client: TestClient) -> None:
    reply = client.get("/api/health")
    assert reply.status_code == 200
    assert reply.json() == {"status": "ok"}


def test_stages_include_today(client: TestClient) -> None:
    body = client.get("/api/stages").json()
    assert body["today"] == "2026-12-22"
    assert [s["id"] for s in body["stages"]] == ["new", "qualified", "proposal", "negotiation", "won", "lost"]
    assert [s["probability"] for s in body["stages"]] == [10, 25, 50, 75, 100, 0]

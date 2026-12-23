import pytest
from fastapi.testclient import TestClient

FRAMING = {
    "x-frame-options": "DENY",
    "content-security-policy": "frame-ancestors 'none'",
    "x-content-type-options": "nosniff",
}


@pytest.mark.parametrize("host", ["evil.example", "evil.example:8000", "localhost.evil.example", "192.168.1.20:8000"])
def test_wrong_host_is_refused(client: TestClient, host: str) -> None:
    reply = client.get("/api/health", headers={"Host": host})
    assert reply.status_code == 403
    assert reply.json()["message"] == "Accountable only answers requests made on this computer."


@pytest.mark.parametrize("host", ["localhost", "localhost:5173", "127.0.0.1:8000", "127.0.0.1"])
def test_own_host_is_allowed(client: TestClient, host: str) -> None:
    assert client.get("/api/health", headers={"Host": host}).status_code == 200


@pytest.mark.parametrize("origin", ["https://evil.example", "http://localhost:3000", "null", ""])
def test_change_from_another_origin_is_refused(client: TestClient, origin: str) -> None:
    reply = client.post("/api/organizations", json={"name": "A"}, headers={"Origin": origin})
    assert reply.status_code == 403
    assert client.get("/api/organizations").json() == []


def test_change_without_origin_is_refused(client: TestClient) -> None:
    client.headers.pop("Origin")
    assert client.post("/api/organizations", json={"name": "A"}).status_code == 403


def test_change_from_127_is_allowed(client: TestClient) -> None:
    assert (
        client.post("/api/organizations", json={"name": "A"}, headers={"Origin": "http://127.0.0.1:5173"}).status_code
        == 201
    )


def test_change_that_isnt_json_is_refused(client: TestClient) -> None:
    reply = client.post("/api/organizations", content=b'{"name": "A"}', headers={"Content-Type": "text/plain"})
    assert reply.status_code == 403
    reply = client.post("/api/organizations", data={"name": "A"})
    assert reply.status_code == 403
    reply = client.patch(
        "/api/organizations/1", content=b"name=A", headers={"Content-Type": "application/x-www-form-urlencoded"}
    )
    assert reply.status_code == 403


def test_delete_needs_the_origin_too(client: TestClient, make_org) -> None:
    org = make_org()
    assert (
        client.delete(f"/api/organizations/{org['id']}", headers={"Origin": "https://evil.example"}).status_code == 403
    )
    assert client.delete(f"/api/organizations/{org['id']}").status_code == 204


@pytest.mark.parametrize("path", ["/api/health", "/api/organizations", "/api/missing", "/docs"])
def test_framing_headers_on_every_reply(client: TestClient, path: str) -> None:
    reply = client.get(path)
    for name, value in FRAMING.items():
        assert reply.headers[name] == value
    refused = client.get(path, headers={"Host": "evil.example"})
    for name, value in FRAMING.items():
        assert refused.headers[name] == value


@pytest.mark.parametrize("path", ["/docs", "/redoc", "/openapi.json", "/api/docs", "/api/openapi.json"])
def test_documentation_pages_are_off(client: TestClient, path: str) -> None:
    assert client.get(path).status_code == 404

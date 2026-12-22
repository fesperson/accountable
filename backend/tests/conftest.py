import pytest
from fastapi.testclient import TestClient
from sqlalchemy import Engine

from app import db
from app.main import create_app

TODAY = "2026-12-22"
ORIGIN = "http://localhost:5173"


@pytest.fixture(autouse=True)
def fixed_today(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setenv("ACCOUNTABLE_TODAY", TODAY)
    monkeypatch.delenv("ACCOUNTABLE_FRONTEND_PORT", raising=False)


@pytest.fixture
def database_url(tmp_path) -> str:  # noqa: ANN001
    return f"sqlite:///{(tmp_path / 'test.db').as_posix()}"


@pytest.fixture
def client(database_url: str):  # noqa: ANN201
    app = create_app(database_url, add_sample_data=False)
    with TestClient(app, base_url="http://localhost:8000", headers={"Origin": ORIGIN}) as test_client:
        yield test_client


@pytest.fixture
def engine(client: TestClient) -> Engine:
    return client.app.state.engine


@pytest.fixture
def fresh_engine(database_url: str) -> Engine:
    engine = db.make_engine(database_url)
    db.upgrade(engine)
    yield engine
    engine.dispose()


def ok(response, status: int = 200) -> dict:  # noqa: ANN001
    assert response.status_code == status, response.text
    return response.json()


@pytest.fixture
def make_org(client: TestClient):  # noqa: ANN201
    def make(**fields) -> dict:  # noqa: ANN003
        return ok(client.post("/api/organizations", json={"name": "Harbor Lane Freight", **fields}), 201)

    return make


@pytest.fixture
def make_contact(client: TestClient, make_org):  # noqa: ANN001, ANN201
    def make(**fields) -> dict:  # noqa: ANN003
        if "organization_id" not in fields:
            fields["organization_id"] = make_org()["id"]
        return ok(client.post("/api/contacts", json={"name": "Dana Whitfield", **fields}), 201)

    return make


@pytest.fixture
def make_deal(client: TestClient, make_org):  # noqa: ANN001, ANN201
    def make(**fields) -> dict:  # noqa: ANN003
        if "organization_id" not in fields:
            fields["organization_id"] = make_org()["id"]
        payload = {"name": "Fleet tracking rollout", "value_cents": 6_400_000, "expected_close_date": "2027-02-01", **fields}
        return ok(client.post("/api/deals", json=payload), 201)

    return make


@pytest.fixture
def make_activity(client: TestClient):  # noqa: ANN201
    def make(**fields) -> dict:  # noqa: ANN003
        payload = {"type": "note", "description": "Talked about the rollout", "occurred_at": "2026-12-20T10:00:00Z", **fields}
        return ok(client.post("/api/activities", json=payload), 201)

    return make

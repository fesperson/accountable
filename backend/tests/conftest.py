from collections.abc import Generator
from typing import Any

import pytest
from app import db
from app.main import create_app
from fastapi import FastAPI
from fastapi.testclient import TestClient
from sqlalchemy import Engine

TODAY = "2026-12-22"
ORIGIN = "http://localhost:5173"


@pytest.fixture(autouse=True)
def fixed_today(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setenv("ACCOUNTABLE_TODAY", TODAY)
    monkeypatch.delenv("ACCOUNTABLE_FRONTEND_PORT", raising=False)


@pytest.fixture
def database_url(tmp_path) -> str:
    return f"sqlite:///{(tmp_path / 'test.db').as_posix()}"


@pytest.fixture
def app(database_url: str) -> FastAPI:
    return create_app(database_url, add_sample_data=False)


@pytest.fixture
def client(app: FastAPI) -> Generator[TestClient]:
    with TestClient(app, base_url="http://localhost:8000", headers={"Origin": ORIGIN}) as test_client:
        yield test_client


@pytest.fixture
def engine(app: FastAPI, client: TestClient) -> Engine:
    """The app's own engine. It exists once `client` has started the app."""
    return app.state.engine


@pytest.fixture
def fresh_engine(database_url: str) -> Generator[Engine]:
    engine = db.make_engine(database_url)
    db.upgrade(engine)
    yield engine
    engine.dispose()


def ok(response, status: int = 200) -> Any:
    """The reply's JSON: an object or a list, depending on the address."""
    assert response.status_code == status, response.text
    return response.json()


@pytest.fixture
def make_org(client: TestClient):
    def make(**fields) -> dict:
        return ok(client.post("/api/organizations", json={"name": "Harbor Lane Freight", **fields}), 201)

    return make


@pytest.fixture
def make_contact(client: TestClient, make_org):
    def make(**fields) -> dict:
        if "organization_id" not in fields:
            fields["organization_id"] = make_org()["id"]
        return ok(client.post("/api/contacts", json={"name": "Dana Whitfield", **fields}), 201)

    return make


@pytest.fixture
def make_deal(client: TestClient, make_org):
    def make(**fields) -> dict:
        if "organization_id" not in fields:
            fields["organization_id"] = make_org()["id"]
        payload = {
            "name": "Fleet tracking rollout",
            "value_cents": 6_400_000,
            "expected_close_date": "2027-02-01",
            **fields,
        }
        return ok(client.post("/api/deals", json=payload), 201)

    return make


@pytest.fixture
def make_activity(client: TestClient):
    def make(**fields) -> dict:
        payload = {
            "type": "note",
            "description": "Talked about the rollout",
            "occurred_at": "2026-12-20T10:00:00Z",
            **fields,
        }
        return ok(client.post("/api/activities", json=payload), 201)

    return make

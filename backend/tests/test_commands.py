import subprocess
import sys
from pathlib import Path

from app import db, sample_data
from app.main import create_app
from app.tables import activities, app_state, contacts, deals, organizations
from conftest import ORIGIN
from fastapi.testclient import TestClient
from sqlalchemy import Engine, func, select

ROOT = Path(__file__).resolve().parents[2]


def counts(engine: Engine) -> tuple[int, ...]:
    with engine.connect() as conn:
        return tuple(
            conn.execute(select(func.count()).select_from(t)).scalar_one()
            for t in (organizations, contacts, deals, activities)
        )


def run_cli(database_url: str, *args: str) -> subprocess.CompletedProcess:
    env = {"ACCOUNTABLE_DATABASE_URL": database_url, "ACCOUNTABLE_TODAY": "2026-12-22", "PATH": ""}
    return subprocess.run(
        [sys.executable, "-m", "app.cli", *args],
        cwd=ROOT,
        env=env,
        capture_output=True,
        text=True,
        timeout=60,
        check=False,
    )


def app_client(database_url: str) -> TestClient:
    return TestClient(create_app(database_url), base_url="http://localhost:8000", headers={"Origin": ORIGIN})


def test_seed_replaces_everything(fresh_engine: Engine) -> None:
    sample_data.seed(fresh_engine)
    with fresh_engine.begin() as conn:
        conn.execute(organizations.insert().values(name="Mine", created_at=func.now(), updated_at=func.now()))
    assert counts(fresh_engine)[0] == 26
    sample_data.seed(fresh_engine)
    assert counts(fresh_engine) == (25, 60, 70, 150)


def test_empty_deletes_every_record_and_keeps_app_state(fresh_engine: Engine) -> None:
    sample_data.seed(fresh_engine)
    sample_data.empty(fresh_engine)
    assert counts(fresh_engine) == (0, 0, 0, 0)
    with fresh_engine.connect() as conn:
        assert conn.execute(select(app_state.c.sample_data_added)).scalar_one() is True


def test_commands_work_on_a_new_database_and_while_another_connection_is_open(database_url: str) -> None:
    result = run_cli(database_url, "seed")
    assert result.returncode == 0, result.stderr
    assert "Sample data added: 25 organizations, 60 contacts, 70 deals and 150 activities" in result.stdout
    engine = db.make_engine(database_url)
    with app_client(database_url) as client:  # the app is running
        with engine.connect() as reader:
            reader.execute(select(organizations)).fetchall()
            result = run_cli(database_url, "empty")
        assert result.returncode == 0, result.stderr
        assert "Every record was deleted" in result.stdout
        # a refresh shows the result
        assert client.get("/api/organizations").json() == []
        assert run_cli(database_url, "seed").returncode == 0
        assert len(client.get("/api/organizations").json()) == 25
    engine.dispose()


def test_a_new_app_adds_the_sample_data_once(database_url: str) -> None:
    with app_client(database_url) as client:
        assert len(client.get("/api/organizations").json()) == 25
        org_id = client.get("/api/organizations").json()[0]["id"]
        assert client.delete(f"/api/organizations/{org_id}").status_code == 204
    # restart: the change is kept and the sample data isn't added again (R2, R3)
    with app_client(database_url) as client:
        assert len(client.get("/api/organizations").json()) == 24


def test_an_emptied_app_stays_empty_after_a_restart(database_url: str) -> None:
    with app_client(database_url):
        pass
    assert run_cli(database_url, "empty").returncode == 0
    with app_client(database_url) as client:
        assert client.get("/api/organizations").json() == []
        assert client.get("/api/deals").json() == []


def test_data_is_still_there_after_a_restart(database_url: str) -> None:
    assert run_cli(database_url, "empty").returncode == 0
    with app_client(database_url) as client:
        org = client.post("/api/organizations", json={"name": "Kept"}).json()
        client.post("/api/contacts", json={"name": "Also kept", "organization_id": org["id"]})
    with app_client(database_url) as client:
        assert [o["name"] for o in client.get("/api/organizations").json()] == ["Kept"]
        assert [c["name"] for c in client.get("/api/contacts").json()] == ["Also kept"]

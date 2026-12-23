import pytest
from app import db
from app.tables import deals, metadata, organizations
from sqlalchemy import Engine, insert, inspect
from sqlalchemy.exc import IntegrityError


def describe(engine: Engine) -> dict:
    inspector = inspect(engine)
    shape = {}
    for table in sorted(t for t in inspector.get_table_names() if t != "alembic_version"):
        shape[table] = {
            "columns": [(c["name"], str(c["type"]), c["nullable"]) for c in inspector.get_columns(table)],
            "primary_key": inspector.get_pk_constraint(table)["constrained_columns"],
            "foreign_keys": sorted(
                (tuple(fk["constrained_columns"]), fk["referred_table"], (fk.get("options") or {}).get("ondelete"))
                for fk in inspector.get_foreign_keys(table)
            ),
            "checks": sorted((c["name"], c["sqltext"]) for c in inspector.get_check_constraints(table)),
            "indexes": sorted((i["name"], tuple(i["column_names"])) for i in inspector.get_indexes(table)),
        }
    return shape


def test_migrated_database_matches_tables(tmp_path) -> None:
    migrated = db.make_engine(f"sqlite:///{tmp_path / 'migrated.db'}")
    db.upgrade(migrated)
    created = db.make_engine(f"sqlite:///{tmp_path / 'created.db'}")
    metadata.create_all(created)
    assert describe(migrated) == describe(created)
    assert set(describe(migrated)) == {"organizations", "contacts", "deals", "activities", "stage_changes", "app_state"}


def test_upgrade_twice_is_harmless(fresh_engine: Engine) -> None:
    db.upgrade(fresh_engine)


def test_links_are_enforced(fresh_engine: Engine) -> None:
    """Proves the foreign_keys PRAGMA is on (C10)."""
    from datetime import date

    with pytest.raises(IntegrityError), fresh_engine.begin() as conn:
        conn.execute(
            insert(deals).values(
                name="Ghost",
                organization_id=999,
                stage="new",
                position=0,
                value_cents=100,
                probability=10,
                expected_close_date=date(2027, 1, 1),
            )
        )


@pytest.mark.parametrize(
    "values",
    [
        {"stage": "maybe"},
        {"probability": 101},
        {"value_cents": -1},
        {"stage": "won"},  # without an actual close date
    ],
)
def test_deal_checks(fresh_engine: Engine, values: dict) -> None:
    from datetime import date

    with fresh_engine.begin() as conn:
        org = conn.execute(insert(organizations).values(name="Acme").returning(organizations.c.id)).scalar_one()
    base = {
        "name": "Deal",
        "organization_id": org,
        "stage": "new",
        "position": 0,
        "value_cents": 100,
        "probability": 10,
        "expected_close_date": date(2027, 1, 1),
    }
    with pytest.raises(IntegrityError), fresh_engine.begin() as conn:
        conn.execute(insert(deals).values(**{**base, **values}))

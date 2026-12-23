import re
from collections import Counter
from datetime import date, timedelta
from itertools import pairwise

import pytest
from app import config, rules, sample_data
from app.tables import activities, contacts, deals, organizations, stage_changes
from sqlalchemy import Engine, select


def rows(engine: Engine, table) -> list[dict]:
    with engine.connect() as conn:
        return [dict(r._mapping) for r in conn.execute(select(table).order_by(table.c.id))]


@pytest.fixture
def seeded(fresh_engine: Engine) -> Engine:
    sample_data.seed(fresh_engine)
    return fresh_engine


def test_the_numbers(seeded: Engine) -> None:
    orgs = rows(seeded, organizations)
    assert len(orgs) == 25
    assert len({o["industry"] for o in orgs}) == 8
    assert len(rows(seeded, contacts)) == 60
    assert len(rows(seeded, deals)) == 70
    assert len(rows(seeded, activities)) == 150


def test_contacts_at_every_status(seeded: Engine) -> None:
    assert set(Counter(c["status"] for c in rows(seeded, contacts))) == {"lead", "qualified", "customer"}


def test_deals_won_in_each_of_the_last_12_months(seeded: Engine) -> None:
    today = config.today()
    months = Counter(
        (d["actual_close_date"].year, d["actual_close_date"].month) for d in rows(seeded, deals) if d["stage"] == "won"
    )
    for back in range(12):
        index = today.year * 12 + today.month - 1 - back
        assert months[(index // 12, index % 12 + 1)] > 0, back


def test_every_stage_present_and_lost_deals_reached_different_stages(seeded: Engine) -> None:
    all_deals = rows(seeded, deals)
    assert {d["stage"] for d in all_deals} == set(rules.STAGES)
    changes = rows(seeded, stage_changes)
    reached = set()
    for deal in (d for d in all_deals if d["stage"] == "lost"):
        history = [
            c["from_stage"]
            for c in sorted(
                (c for c in changes if c["deal_id"] == deal["id"]), key=lambda c: c["changed_at"], reverse=True
            )
        ]
        reached.add(rules.furthest_stage("lost", history))
    assert reached == set(rules.OPEN_STAGES)


def test_open_deals_close_over_the_next_3_months_and_4_are_late(seeded: Engine) -> None:
    today = config.today()
    open_deals = [d for d in rows(seeded, deals) if rules.is_open(d["stage"])]
    assert sum(rules.is_late(d["stage"], d["expected_close_date"], today) for d in open_deals) == 4
    assert max(d["expected_close_date"] for d in open_deals) <= today + timedelta(days=92)


def test_follow_ups(seeded: Engine) -> None:
    today = config.today()
    pending = [a for a in rows(seeded, activities) if a["follow_up_date"] and not a["follow_up_done"]]
    statuses = Counter(rules.follow_up_status(a["follow_up_date"], today) for a in pending)
    assert statuses["overdue"] == 4
    assert statuses["today"] == 2
    upcoming = [a for a in pending if rules.follow_up_status(a["follow_up_date"], today) == "upcoming"]
    assert len(upcoming) == 8
    assert all(a["follow_up_date"] <= today + timedelta(days=14) for a in upcoming)
    assert any(a["follow_up_done"] for a in rows(seeded, activities))


def test_stage_changes_agree_with_each_deal(seeded: Engine) -> None:
    changes = rows(seeded, stage_changes)
    now = config.now()
    for deal in rows(seeded, deals):
        history = sorted((c for c in changes if c["deal_id"] == deal["id"]), key=lambda c: c["changed_at"])
        if not history:
            assert deal["stage"] == "new"
            continue
        assert history[0]["from_stage"] == "new"
        for before, after in pairwise(history):
            assert before["to_stage"] == after["from_stage"]
        assert history[-1]["to_stage"] == deal["stage"]
        assert all(c["changed_at"] <= now for c in history)
        assert all(c["changed_at"] >= deal["created_at"] for c in history)
        if deal["stage"] in rules.CLOSED_STAGES:
            assert history[-1]["changed_at"].astimezone().date() == deal["actual_close_date"]
            assert deal["actual_close_date"] <= config.today()
        else:
            assert deal["actual_close_date"] is None


def test_won_deals_main_contacts_are_customers(seeded: Engine) -> None:
    by_id = {c["id"]: c for c in rows(seeded, contacts)}
    for deal in rows(seeded, deals):
        if deal["stage"] == "won" and deal["main_contact_id"]:
            assert by_id[deal["main_contact_id"]]["status"] == "customer"


def test_nothing_can_belong_to_anyone_real(seeded: Engine) -> None:
    for org in rows(seeded, organizations):
        assert re.fullmatch(r"https://www\.[a-z]+\.example", org["website"])
    for contact in rows(seeded, contacts):
        assert re.fullmatch(r"[a-z]+\.[a-z]+@www\.[a-z]+\.example|[a-z]+\.[a-z]+@[a-z]+\.example", contact["email"]), (
            contact["email"]
        )
        assert re.search(r"555-01\d\d$", contact["phone"])


def test_activities_never_in_the_future(seeded: Engine) -> None:
    today = config.today()
    assert all(a["occurred_at"].astimezone().date() <= today for a in rows(seeded, activities))


def _shape(engine: Engine) -> tuple:
    return (
        [(o["name"], o["industry"], o["website"]) for o in rows(engine, organizations)],
        [(c["name"], c["email"], c["status"], c["organization_id"]) for c in rows(engine, contacts)],
        [
            (d["name"], d["stage"], d["value_cents"], d["probability"], d["position"], d["main_contact_id"])
            for d in rows(engine, deals)
        ],
        [
            (a["type"], a["description"], a["contact_id"], a["deal_id"], a["follow_up_done"])
            for a in rows(engine, activities)
        ],
        [(c["deal_id"], c["from_stage"], c["to_stage"]) for c in rows(engine, stage_changes)],
    )


def _late_and_overdue(engine: Engine) -> tuple[int, int, int]:
    today = config.today()
    late = sum(rules.is_late(d["stage"], d["expected_close_date"], today) for d in rows(engine, deals))
    pending = [a for a in rows(engine, activities) if a["follow_up_date"] and not a["follow_up_done"]]
    overdue = sum(rules.follow_up_status(a["follow_up_date"], today) == "overdue" for a in pending)
    due_today = sum(rules.follow_up_status(a["follow_up_date"], today) == "today" for a in pending)
    return late, overdue, due_today


@pytest.mark.parametrize("other_day", ["2027-03-01", "2027-07-31", "2026-02-01"])
def test_the_same_each_time_apart_from_dates(
    fresh_engine: Engine, monkeypatch: pytest.MonkeyPatch, other_day: str
) -> None:
    sample_data.seed(fresh_engine)
    first, first_counts = _shape(fresh_engine), _late_and_overdue(fresh_engine)
    first_dates = [d["expected_close_date"] for d in rows(fresh_engine, deals)]
    monkeypatch.setenv("ACCOUNTABLE_TODAY", other_day)
    sample_data.seed(fresh_engine)
    assert _shape(fresh_engine) == first
    # dates move with today, so the same number of deals are late and follow-ups overdue (C7)
    assert _late_and_overdue(fresh_engine) == first_counts == (4, 4, 2)
    assert [d["expected_close_date"] for d in rows(fresh_engine, deals)] != first_dates
    assert config.today() == date.fromisoformat(other_day)


def test_large_size_for_the_speed_run(fresh_engine: Engine) -> None:
    counts = sample_data.seed(fresh_engine, size=500)
    assert counts == {"organizations": 500, "contacts": 500, "deals": 500, "activities": 500}

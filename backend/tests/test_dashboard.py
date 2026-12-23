"""The dashboard against a small set of data worked out by hand. Today is Tuesday, Dec 22, 2026."""

import pytest
from conftest import ok
from fastapi.testclient import TestClient


@pytest.fixture
def data(client: TestClient, make_org, make_contact, make_deal, make_activity) -> dict:
    org = make_org()
    contact = make_contact(organization_id=org["id"])
    o = {"organization_id": org["id"]}
    deals = {
        "N1": make_deal(**o, name="N1", stage="new", value_cents=1_000_000, expected_close_date="2027-01-10"),
        "Q1": make_deal(
            **o, name="Q1", stage="qualified", value_cents=2_000_000, probability=30, expected_close_date="2026-12-20"
        ),
        "P1": make_deal(**o, name="P1", stage="proposal", value_cents=3_333_333, expected_close_date="2027-02-01"),
        "G1": make_deal(**o, name="G1", stage="negotiation", value_cents=4_000_000, expected_close_date="2026-12-21"),
        "W1": make_deal(**o, name="W1", stage="won", value_cents=5_000_000, actual_close_date="2026-12-05"),
        "W2": make_deal(**o, name="W2", stage="won", value_cents=3_000_000, actual_close_date="2026-11-15"),
        "W3": make_deal(**o, name="W3", stage="won", value_cents=1_000_000, actual_close_date="2026-01-10"),
        "W4": make_deal(**o, name="W4", stage="won", value_cents=9_900_000, actual_close_date="2025-12-31"),
        "L1": make_deal(**o, name="L1", stage="lost", value_cents=500_000, actual_close_date="2026-10-01"),
        "L2": make_deal(**o, name="L2", stage="proposal", value_cents=700_000, expected_close_date="2026-12-30"),
    }
    # L2 reached Proposal, then was lost: it counts up to Proposal in the funnel
    ok(client.post(f"/api/deals/{deals['L2']['id']}/move", json={"stage": "lost", "actual_close_date": "2026-09-01"}))
    c = {"contact_id": contact["id"]}
    follow_ups = {
        "f1": make_activity(**c, description="f1", follow_up_date="2026-12-16", occurred_at="2026-12-01T10:00:00Z"),
        "f2": make_activity(**c, description="f2", follow_up_date="2026-12-21", occurred_at="2026-12-02T10:00:00Z"),
        "f3": make_activity(**c, description="f3", follow_up_date="2026-12-22", occurred_at="2026-12-03T10:00:00Z"),
        "f4": make_activity(
            deal_id=deals["N1"]["id"], description="f4", follow_up_date="2026-12-24", occurred_at="2026-12-04T10:00:00Z"
        ),
        "f5": make_activity(**c, description="f5", follow_up_date="2026-12-23", occurred_at="2026-12-05T10:00:00Z"),
        "f6": make_activity(
            **c, description="f6", follow_up_date="2026-12-10", follow_up_done=True, occurred_at="2026-12-06T10:00:00Z"
        ),
    }
    for day in range(7, 13):
        make_activity(**c, description=f"note {day}", occurred_at=f"2026-12-{day:02d}T10:00:00Z")
    return {"deals": deals, "follow_ups": follow_ups, "contact": contact}


def test_headline_figures(client: TestClient, data: dict) -> None:
    d = ok(client.get("/api/dashboard"))
    assert d["open_pipeline_cents"] == 10_333_333
    assert (d["open_count"], d["late_count"]) == (4, 2)
    # 1,000,000×10 + 2,000,000×30 + 3,333,333×50 + 4,000,000×75 = 536,666,650, /100 = 5,366,666.5, rounded once
    assert d["expected_revenue_cents"] == 5_366_667
    assert (d["won_this_month_cents"], d["won_this_month_count"]) == (5_000_000, 1)
    assert (d["won_last_month_cents"], d["last_month_label"]) == (3_000_000, "November")
    assert (d["follow_ups_overdue"], d["follow_ups_due_today"]) == (2, 1)
    assert d["record_count"] == 1 + 1 + 10


def test_twelve_months(client: TestClient, data: dict) -> None:
    months = ok(client.get("/api/dashboard"))["months"]
    assert [m["month"] for m in months] == [f"2026-{m:02d}" for m in range(1, 13)]
    assert [m["label"] for m in months][:3] == ["Jan", "Feb", "Mar"]
    revenue = {m["month"]: (m["revenue_cents"], m["count"]) for m in months}
    assert revenue["2026-01"] == (1_000_000, 1)
    assert revenue["2026-02"] == (0, 0)  # an empty month
    assert revenue["2026-11"] == (3_000_000, 1)
    assert revenue["2026-12"] == (5_000_000, 1)
    assert ok(client.get("/api/dashboard"))["won_last_12_months_cents"] == 9_000_000  # Dec 2025 is outside


def test_open_stages(client: TestClient, data: dict) -> None:
    stages = {
        s["stage"]: (s["count"], s["value_cents"], s["expected_cents"])
        for s in ok(client.get("/api/dashboard"))["stages"]
    }
    assert stages == {
        "new": (1, 1_000_000, 100_000),
        "qualified": (1, 2_000_000, 600_000),
        "proposal": (1, 3_333_333, 1_666_667),
        "negotiation": (1, 4_000_000, 3_000_000),
    }


def test_funnel(client: TestClient, data: dict) -> None:
    funnel = [(f["stage"], f["count"], f["value_cents"]) for f in ok(client.get("/api/dashboard"))["funnel"]]
    assert funnel == [
        ("new", 10, 30_433_333),
        ("qualified", 8, 28_933_333),
        ("proposal", 7, 26_933_333),
        ("negotiation", 5, 22_900_000),
        ("won", 4, 18_900_000),
    ]


def test_follow_ups_in_order(client: TestClient, data: dict) -> None:
    follow_ups = ok(client.get("/api/dashboard"))["follow_ups"]
    assert [f["description"] for f in follow_ups] == ["f1", "f2", "f3", "f5", "f4"]
    assert [f["follow_up_status"] for f in follow_ups] == ["overdue", "overdue", "today", "upcoming", "upcoming"]
    assert [f["days_away"] for f in follow_ups] == [-6, -1, 0, 1, 2]
    assert follow_ups[4]["deal"]["name"] == "N1"
    assert follow_ups[0]["organization_name"] == "Harbor Lane Freight"


def test_recent_activity(client: TestClient, data: dict) -> None:
    recent = ok(client.get("/api/dashboard"))["recent"]
    assert len(recent) == 10
    # the stage change happened today, after every activity
    assert recent[0]["text"] == "Moved from Proposal to Lost"
    assert recent[0]["deal"] == {"id": data["deals"]["L2"]["id"], "name": "L2"}
    assert recent[0]["type"] == "stage"
    assert [r["text"] for r in recent[1:4]] == ["note 12", "note 11", "note 10"]
    assert recent[1]["contact"] == {"id": data["contact"]["id"], "name": "Dana Whitfield"}
    assert recent[-1]["text"] == "f4"
    assert recent[-1]["deal"]["name"] == "N1"


def test_a_change_shows_in_the_next_reply(client: TestClient, data: dict, make_activity) -> None:
    ok(
        client.post(
            f"/api/deals/{data['deals']['N1']['id']}/move", json={"stage": "won", "actual_close_date": "2026-12-22"}
        )
    )
    make_activity(contact_id=data["contact"]["id"], follow_up_date="2026-12-15")
    ok(client.patch(f"/api/activities/{data['follow_ups']['f3']['id']}", json={"follow_up_done": True}))
    d = ok(client.get("/api/dashboard"))
    assert (d["won_this_month_cents"], d["won_this_month_count"]) == (6_000_000, 2)
    assert d["months"][-1]["revenue_cents"] == 6_000_000
    assert d["open_pipeline_cents"] == 9_333_333
    assert (d["follow_ups_overdue"], d["follow_ups_due_today"]) == (3, 0)


def test_all_zeros_when_empty(client: TestClient) -> None:
    d = ok(client.get("/api/dashboard"))
    assert d["record_count"] == 0
    assert (
        d["open_pipeline_cents"]
        == d["expected_revenue_cents"]
        == d["won_this_month_cents"]
        == d["follow_ups_overdue"]
        == 0
    )
    assert len(d["months"]) == 12 and all(m["revenue_cents"] == 0 and m["count"] == 0 for m in d["months"])
    assert [s["count"] for s in d["stages"]] == [0, 0, 0, 0]
    assert [f["value_cents"] for f in d["funnel"]] == [0, 0, 0, 0, 0]
    assert d["recent"] == [] and d["follow_ups"] == []

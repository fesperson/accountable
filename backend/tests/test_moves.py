import pytest
from conftest import ok
from fastapi.testclient import TestClient


@pytest.fixture
def board(client: TestClient, make_org, make_contact, make_deal) -> dict:
    """Three deals in Proposal, top to bottom A, B, C, and one in Negotiation, D."""
    org = make_org()
    contact = make_contact(organization_id=org["id"])
    deals = {}
    for name in ["C", "B", "A"]:
        deals[name] = make_deal(organization_id=org["id"], name=name, stage="proposal", main_contact_id=contact["id"])
    deals["D"] = make_deal(organization_id=org["id"], name="D", stage="negotiation")
    return {"deals": deals, "contact": contact, "org": org}


def column(client: TestClient, stage: str) -> list[str]:
    rows = [d for d in ok(client.get("/api/deals")) if d["stage"] == stage]
    return [d["name"] for d in sorted(rows, key=lambda d: d["position"])]


def move(client: TestClient, deal: dict, **body):
    return client.post(f"/api/deals/{deal['id']}/move", json=body)


def timeline(client: TestClient, deal: dict) -> list[dict]:
    return ok(client.get(f"/api/deals/{deal['id']}/timeline"))


def test_within_a_column(client: TestClient, board: dict) -> None:
    d = board["deals"]
    assert column(client, "proposal") == ["A", "B", "C"]
    ok(move(client, d["C"], stage="proposal", before_id=d["A"]["id"]))
    assert column(client, "proposal") == ["C", "A", "B"]
    ok(move(client, d["C"], stage="proposal", before_id=None))
    assert column(client, "proposal") == ["A", "B", "C"]
    ok(move(client, d["A"], stage="proposal", before_id=d["C"]["id"]))
    assert column(client, "proposal") == ["B", "A", "C"]
    # within a column: no stage change entry (A4)
    assert timeline(client, d["A"]) == []


def test_to_another_column_before_a_card_and_last(client: TestClient, board: dict) -> None:
    d = board["deals"]
    moved = ok(move(client, d["B"], stage="negotiation", before_id=d["D"]["id"]))
    assert (moved["stage"], moved["probability"]) == ("negotiation", 75)
    assert column(client, "negotiation") == ["B", "D"]
    assert column(client, "proposal") == ["A", "C"]
    ok(move(client, d["A"], stage="negotiation", before_id=None))
    assert column(client, "negotiation") == ["B", "D", "A"]
    entries = timeline(client, d["B"])
    assert len(entries) == 1
    assert entries[0]["text"] == "Moved from Proposal to Negotiation"


@pytest.mark.parametrize("stage", ["won", "lost"])
def test_to_closed_needs_a_date_not_in_the_future(client: TestClient, board: dict, stage: str) -> None:
    d = board["deals"]
    reply = move(client, d["A"], stage=stage)
    assert reply.status_code == 422
    assert "actual_close_date" in reply.json()["fields"]
    reply = move(client, d["A"], stage=stage, actual_close_date="2026-12-23")
    assert reply.status_code == 422
    moved = ok(move(client, d["A"], stage=stage, actual_close_date="2026-12-22"))
    assert (moved["stage"], moved["actual_close_date"], moved["probability"]) == (
        stage,
        "2026-12-22",
        100 if stage == "won" else 0,
    )


def test_won_to_lost_asks_too(client: TestClient, board: dict) -> None:
    d = board["deals"]
    ok(move(client, d["A"], stage="won", actual_close_date="2026-12-20"))
    assert move(client, d["A"], stage="lost").status_code == 422
    lost = ok(move(client, d["A"], stage="lost", actual_close_date="2026-12-21"))
    assert lost["actual_close_date"] == "2026-12-21"
    # the edit form too
    assert client.patch(f"/api/deals/{d['A']['id']}", json={"stage": "won"}).status_code == 422


def test_reopening_clears_the_actual_date(client: TestClient, board: dict) -> None:
    d = board["deals"]
    expected = d["A"]["expected_close_date"]
    ok(move(client, d["A"], stage="won", actual_close_date="2026-12-20"))
    reopened = ok(move(client, d["A"], stage="qualified"))
    assert (
        reopened["actual_close_date"],
        reopened["expected_close_date"],
        reopened["close_date"],
        reopened["probability"],
    ) == (
        None,
        expected,
        expected,
        25,
    )
    edited = ok(client.patch(f"/api/deals/{d['B']['id']}", json={"stage": "lost", "actual_close_date": "2026-12-01"}))
    assert edited["actual_close_date"] == "2026-12-01"
    assert ok(client.patch(f"/api/deals/{d['B']['id']}", json={"stage": "new"}))["actual_close_date"] is None


def test_winning_makes_the_main_contact_a_customer(client: TestClient, board: dict, make_contact) -> None:
    d, contact = board["deals"], board["contact"]
    ok(move(client, d["A"], stage="won", actual_close_date="2026-12-20"))
    assert ok(client.get(f"/api/contacts/{contact['id']}"))["status"] == "customer"
    # set back by hand, then leaving Won doesn't change it
    ok(client.patch(f"/api/contacts/{contact['id']}", json={"status": "qualified"}))
    ok(move(client, d["A"], stage="negotiation"))
    assert ok(client.get(f"/api/contacts/{contact['id']}"))["status"] == "qualified"
    # changing the main contact of a won deal later changes nobody's status
    ok(move(client, d["A"], stage="won", actual_close_date="2026-12-20"))
    other = make_contact(organization_id=board["org"]["id"], name="Other")
    ok(client.patch(f"/api/deals/{d['A']['id']}", json={"main_contact_id": other["id"]}))
    assert ok(client.get(f"/api/contacts/{other['id']}"))["status"] == "lead"


def test_winning_from_the_edit_form_with_a_new_main_contact(client: TestClient, board: dict, make_contact) -> None:
    other = make_contact(organization_id=board["org"]["id"], name="Other")
    deal = board["deals"]["A"]
    ok(
        client.patch(
            f"/api/deals/{deal['id']}",
            json={"stage": "won", "main_contact_id": other["id"], "actual_close_date": "2026-12-22"},
        )
    )
    assert ok(client.get(f"/api/contacts/{other['id']}"))["status"] == "customer"


def test_one_entry_per_stage_change(client: TestClient, board: dict) -> None:
    d = board["deals"]
    ok(move(client, d["A"], stage="negotiation"))
    ok(client.patch(f"/api/deals/{d['A']['id']}", json={"stage": "won", "actual_close_date": "2026-12-22"}))
    ok(client.patch(f"/api/deals/{d['A']['id']}", json={"name": "Renamed"}))
    texts = [e["text"] for e in timeline(client, d["A"])]
    assert texts == ["Moved from Negotiation to Won", "Moved from Proposal to Negotiation"]


def test_failed_move_changes_nothing(client: TestClient, board: dict) -> None:
    d = board["deals"]
    before = ok(client.get("/api/deals"))
    assert move(client, d["A"], stage="won", actual_close_date="2030-01-01").status_code == 422
    assert (
        move(client, d["A"], stage="negotiation", before_id=d["B"]["id"]).status_code == 422
    )  # B isn't in Negotiation
    assert move(client, d["A"], stage="proposal", before_id=d["A"]["id"]).status_code == 422
    assert move(client, d["A"], stage="nowhere").status_code == 422
    assert client.post("/api/deals/999/move", json={"stage": "new"}).status_code == 404
    assert ok(client.get("/api/deals")) == before
    assert timeline(client, d["A"]) == []

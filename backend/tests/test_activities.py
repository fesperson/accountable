import pytest
from conftest import ok
from fastapi.testclient import TestClient


def test_exactly_one_of_contact_or_deal(client: TestClient, make_contact, make_deal) -> None:
    contact, deal = make_contact(), make_deal()
    base = {"type": "note", "description": "Hello", "occurred_at": "2026-12-20T10:00:00Z"}
    assert client.post("/api/activities", json=base).status_code == 422
    assert (
        client.post("/api/activities", json={**base, "contact_id": contact["id"], "deal_id": deal["id"]}).status_code
        == 422
    )
    assert client.post("/api/activities", json={**base, "contact_id": 999}).status_code == 422
    on_contact = ok(client.post("/api/activities", json={**base, "contact_id": contact["id"]}), 201)
    assert on_contact["contact"] == {"id": contact["id"], "name": "Dana Whitfield"}
    assert on_contact["organization_name"] == "Harbor Lane Freight"
    on_deal = ok(client.post("/api/activities", json={**base, "deal_id": deal["id"]}), 201)
    assert on_deal["deal"]["name"] == "Fleet tracking rollout"
    # the owner can't be changed afterwards
    assert client.patch(f"/api/activities/{on_deal['id']}", json={"contact_id": contact["id"]}).status_code == 422


@pytest.mark.parametrize("kind", ["note", "call", "email"])
def test_type_values(make_contact, make_activity, kind: str) -> None:
    assert make_activity(contact_id=make_contact()["id"], type=kind)["type"] == kind


def test_unknown_type(client: TestClient, make_contact) -> None:
    reply = client.post(
        "/api/activities",
        json={
            "contact_id": make_contact()["id"],
            "type": "meeting",
            "description": "x",
            "occurred_at": "2026-12-20T10:00:00Z",
        },
    )
    assert reply.json()["fields"] == {"type": "Choose one of the options."}


def test_when_it_happened_cant_be_after_today(client: TestClient, make_contact, make_activity) -> None:
    contact = make_contact()
    reply = client.post(
        "/api/activities",
        json={"contact_id": contact["id"], "type": "call", "description": "x", "occurred_at": "2026-12-24T10:00:00Z"},
    )
    assert reply.status_code == 422
    assert "follow-up" in reply.json()["fields"]["occurred_at"]
    activity = make_activity(contact_id=contact["id"], occurred_at="2026-12-22T09:00:00Z")
    assert (
        client.patch(f"/api/activities/{activity['id']}", json={"occurred_at": "2027-01-02T09:00:00Z"}).status_code
        == 422
    )
    # a time without a zone is refused rather than guessed
    reply = client.post(
        "/api/activities",
        json={"contact_id": contact["id"], "type": "call", "description": "x", "occurred_at": "2026-12-20T10:00:00"},
    )
    assert reply.json()["fields"] == {"occurred_at": "Enter a valid date and time."}


def test_done_is_always_no_without_a_follow_up_date(client: TestClient, make_contact, make_activity) -> None:
    contact = make_contact()
    plain = make_activity(contact_id=contact["id"], follow_up_done=True)
    assert plain["follow_up_done"] is False
    reply = client.patch(f"/api/activities/{plain['id']}", json={"follow_up_done": True})
    assert reply.status_code == 422
    task = make_activity(contact_id=contact["id"], follow_up_date="2026-12-24")
    done = ok(client.patch(f"/api/activities/{task['id']}", json={"follow_up_done": True}))
    assert done["follow_up_done"] is True
    # removing the date makes it not done again
    cleared = ok(client.patch(f"/api/activities/{task['id']}", json={"follow_up_date": None}))
    assert (cleared["follow_up_date"], cleared["follow_up_done"]) == (None, False)


def test_edit_delete_done_and_not_done(client: TestClient, make_deal, make_activity) -> None:
    activity = make_activity(deal_id=make_deal()["id"], follow_up_date="2026-12-20")
    assert (activity["follow_up_status"], activity["days_away"]) == ("overdue", -2)
    edited = ok(
        client.patch(f"/api/activities/{activity['id']}", json={"description": "Called about pricing", "type": "call"})
    )
    assert (edited["description"], edited["type"], edited["follow_up_date"]) == (
        "Called about pricing",
        "call",
        "2026-12-20",
    )
    assert (
        ok(client.patch(f"/api/activities/{activity['id']}", json={"follow_up_done": True}))["follow_up_done"] is True
    )
    assert (
        ok(client.patch(f"/api/activities/{activity['id']}", json={"follow_up_done": False}))["follow_up_done"] is False
    )
    assert client.delete(f"/api/activities/{activity['id']}").status_code == 204
    assert client.delete(f"/api/activities/{activity['id']}").status_code == 404
    assert client.patch(f"/api/activities/{activity['id']}", json={"description": "x"}).status_code == 404


def test_description_required_and_limited(client: TestClient, make_contact) -> None:
    base = {"contact_id": make_contact()["id"], "type": "note", "occurred_at": "2026-12-20T10:00:00Z"}
    assert client.post("/api/activities", json={**base, "description": " "}).json()["fields"] == {
        "description": "Enter a description."
    }
    assert client.post("/api/activities", json={**base, "description": "x" * 5001}).json()["fields"] == {
        "description": "Use 5000 characters or fewer."
    }

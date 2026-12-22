from fastapi.testclient import TestClient

from conftest import ok


def test_newest_first_with_stage_changes_mixed_in(client: TestClient, make_deal, make_activity) -> None:  # noqa: ANN001
    deal = make_deal()
    make_activity(deal_id=deal["id"], description="Oldest", occurred_at="2026-12-01T10:00:00Z")
    make_activity(deal_id=deal["id"], description="Middle", occurred_at="2026-12-10T10:00:00Z")
    ok(client.post(f"/api/deals/{deal['id']}/move", json={"stage": "qualified"}))  # now, on Dec 22
    make_activity(deal_id=deal["id"], description="Earlier today", occurred_at="2026-12-21T23:00:00Z")
    entries = ok(client.get(f"/api/deals/{deal['id']}/timeline"))
    labels = [e.get("description") or e.get("text") for e in entries]
    assert labels[-2:] == ["Middle", "Oldest"]
    assert set(labels[:2]) == {"Moved from New to Qualified", "Earlier today"}


def test_stage_change_entries_are_marked_and_cant_be_changed(client: TestClient, make_deal) -> None:  # noqa: ANN001
    deal = make_deal()
    ok(client.post(f"/api/deals/{deal['id']}/move", json={"stage": "proposal"}))
    entry = ok(client.get(f"/api/deals/{deal['id']}/timeline"))[0]
    assert entry["kind"] == "stage_change"
    assert (entry["from_stage"], entry["to_stage"]) == ("new", "proposal")
    assert client.patch(f"/api/activities/{entry['id']}", json={"description": "Changed"}).status_code == 404
    assert client.delete(f"/api/activities/{entry['id']}").status_code == 404
    assert ok(client.get(f"/api/deals/{deal['id']}/timeline"))[0]["text"] == "Moved from New to Proposal"


def test_contact_timeline_includes_their_deals(client: TestClient, make_org, make_contact, make_deal, make_activity) -> None:  # noqa: ANN001
    org = make_org()
    contact = make_contact(organization_id=org["id"])
    other = make_contact(organization_id=org["id"], name="Other")
    theirs = make_deal(organization_id=org["id"], name="Theirs", main_contact_id=contact["id"])
    formerly = make_deal(organization_id=org["id"], name="Formerly theirs", main_contact_id=contact["id"])
    make_activity(contact_id=contact["id"], description="Own note", occurred_at="2026-12-15T10:00:00Z")
    make_activity(deal_id=theirs["id"], description="Deal call", occurred_at="2026-12-16T10:00:00Z")
    make_activity(deal_id=formerly["id"], description="Old deal note", occurred_at="2026-12-17T10:00:00Z")
    make_activity(contact_id=other["id"], description="Someone else's")
    ok(client.post(f"/api/deals/{theirs['id']}/move", json={"stage": "qualified"}))
    ok(client.patch(f"/api/deals/{formerly['id']}", json={"main_contact_id": other["id"]}))

    entries = ok(client.get(f"/api/contacts/{contact['id']}/timeline"))
    labels = [e.get("description") or e.get("text") for e in entries]
    assert labels == ["Moved from New to Qualified", "Deal call", "Own note"]
    # each deal entry names its deal
    assert entries[0]["deal"] == {"id": theirs["id"], "name": "Theirs"}
    assert entries[1]["deal"] == {"id": theirs["id"], "name": "Theirs"}
    assert entries[2]["deal"] is None
    # the other contact now sees the old deal's note
    other_labels = [e.get("description") or e.get("text") for e in ok(client.get(f"/api/contacts/{other['id']}/timeline"))]
    assert "Old deal note" in other_labels


def test_missing_records(client: TestClient) -> None:
    assert client.get("/api/contacts/999/timeline").status_code == 404
    assert client.get("/api/deals/999/timeline").status_code == 404

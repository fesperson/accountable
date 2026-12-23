from conftest import ok
from fastapi.testclient import TestClient


def test_add_and_list_with_counts(client: TestClient, make_org, make_contact, make_deal) -> None:
    org = make_org(
        name="Harbor Lane Freight", website="harborlane.example", industry="Logistics", notes="Met at the expo"
    )
    assert org["website"] == "https://harborlane.example"
    make_contact(organization_id=org["id"])
    make_contact(organization_id=org["id"], name="Sam Okafor")
    make_deal(organization_id=org["id"])
    make_deal(organization_id=org["id"], stage="won", actual_close_date="2026-12-01")
    listed = ok(client.get("/api/organizations"))
    assert len(listed) == 1
    row = listed[0]
    assert (row["name"], row["industry"], row["contact_count"], row["deal_count"], row["open_deal_count"]) == (
        "Harbor Lane Freight",
        "Logistics",
        2,
        2,
        1,
    )


def test_one_comes_with_its_contacts_and_deals(client: TestClient, make_org, make_contact, make_deal) -> None:
    org = make_org()
    other = make_org(name="Fernbank Clinics")
    make_contact(organization_id=org["id"])
    make_contact(organization_id=other["id"], name="Someone Else")
    make_deal(organization_id=org["id"])
    detail = ok(client.get(f"/api/organizations/{org['id']}"))
    assert [c["name"] for c in detail["contacts"]] == ["Dana Whitfield"]
    assert [d["name"] for d in detail["deals"]] == ["Fleet tracking rollout"]
    assert detail["notes"] is None


def test_change_only_the_fields_sent(client: TestClient, make_org) -> None:
    org = make_org(industry="Logistics", notes="Keep")
    changed = ok(client.patch(f"/api/organizations/{org['id']}", json={"industry": "Shipping"}))
    assert (changed["name"], changed["industry"], changed["notes"]) == ("Harbor Lane Freight", "Shipping", "Keep")
    cleared = ok(client.patch(f"/api/organizations/{org['id']}", json={"notes": ""}))
    assert cleared["notes"] is None


def test_length_limits(client: TestClient, make_org) -> None:
    reply = client.post("/api/organizations", json={"name": "x" * 201})
    assert reply.status_code == 422
    assert reply.json()["fields"]["name"] == "Use 200 characters or fewer."
    assert client.post("/api/organizations", json={"name": "x" * 200}).status_code == 201
    assert client.post("/api/organizations", json={"name": "A", "industry": "x" * 101}).status_code == 422
    assert client.post("/api/organizations", json={"name": "A", "notes": "x" * 5001}).status_code == 422
    org = make_org()
    reply = client.patch(f"/api/organizations/{org['id']}", json={"name": "  "})
    assert reply.json()["fields"]["name"] == "Enter a name."


def test_two_organizations_can_share_a_name(make_org) -> None:
    assert make_org()["id"] != make_org()["id"]


def test_website_rule(client: TestClient) -> None:
    reply = client.post("/api/organizations", json={"name": "A", "website": "javascript:alert(1)"})
    assert reply.status_code == 422
    assert "http" in reply.json()["fields"]["website"]
    assert (
        ok(client.post("/api/organizations", json={"name": "A", "website": "http://a.example"}), 201)["website"]
        == "http://a.example"
    )


def test_missing_organization(client: TestClient) -> None:
    assert client.get("/api/organizations/999").status_code == 404
    assert client.patch("/api/organizations/999", json={"name": "B"}).status_code == 404
    assert client.delete("/api/organizations/999").status_code == 404

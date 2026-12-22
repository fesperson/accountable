from fastapi.testclient import TestClient

from conftest import ok


def test_organization_required_when_adding(client: TestClient) -> None:
    reply = client.post("/api/contacts", json={"name": "Dana Whitfield"})
    assert reply.status_code == 422
    assert reply.json()["fields"] == {"organization_id": "Choose an organization."}
    reply = client.post("/api/contacts", json={"name": "Dana Whitfield", "organization_id": 999})
    assert reply.json()["fields"] == {"organization_id": "Choose an organization from the list."}


def test_contact_that_lost_their_organization_can_still_be_edited(client: TestClient, make_org, make_contact) -> None:  # noqa: ANN001
    org = make_org()
    contact = make_contact(organization_id=org["id"])
    assert client.delete(f"/api/organizations/{org['id']}").status_code == 204
    edited = ok(client.patch(f"/api/contacts/{contact['id']}", json={"job_title": "Operations lead"}))
    assert edited["organization_id"] is None
    assert edited["job_title"] == "Operations lead"
    # but it can't be cleared by hand (C4)
    reply = client.patch(f"/api/contacts/{contact['id']}", json={"organization_id": None})
    assert reply.status_code == 422


def test_email_check(client: TestClient, make_org) -> None:  # noqa: ANN001
    org = make_org()
    reply = client.post("/api/contacts", json={"name": "Dana", "organization_id": org["id"], "email": "dana@"})
    assert reply.status_code == 422
    assert reply.json()["fields"]["email"].startswith("Enter a valid email address")
    good = ok(client.post("/api/contacts", json={"name": "Dana", "organization_id": org["id"], "email": " dana@harborlane.example "}), 201)
    assert good["email"] == "dana@harborlane.example"


def test_status_values_and_starts_as_lead(client: TestClient, make_contact) -> None:  # noqa: ANN001
    contact = make_contact()
    assert contact["status"] == "lead"
    assert ok(client.patch(f"/api/contacts/{contact['id']}", json={"status": "qualified"}))["status"] == "qualified"
    reply = client.patch(f"/api/contacts/{contact['id']}", json={"status": "vip"})
    assert reply.status_code == 422
    assert reply.json()["fields"]["status"] == "Choose one of the options."


def test_list_carries_organization_name(client: TestClient, make_org, make_contact) -> None:  # noqa: ANN001
    org = make_org(name="Fernbank Clinics")
    make_contact(organization_id=org["id"], job_title="Practice manager", phone="555-0142", email="dana@fernbank.example")
    row = ok(client.get("/api/contacts"))[0]
    assert (row["name"], row["job_title"], row["organization_name"], row["email"], row["phone"], row["status"]) == (
        "Dana Whitfield",
        "Practice manager",
        "Fernbank Clinics",
        "dana@fernbank.example",
        "555-0142",
        "lead",
    )


def test_one_comes_with_organization_and_deals(client: TestClient, make_org, make_contact, make_deal) -> None:  # noqa: ANN001
    org = make_org()
    contact = make_contact(organization_id=org["id"])
    make_deal(organization_id=org["id"], main_contact_id=contact["id"])
    make_deal(organization_id=org["id"], name="Not theirs")
    detail = ok(client.get(f"/api/contacts/{contact['id']}"))
    assert detail["organization"]["name"] == "Harbor Lane Freight"
    assert [d["name"] for d in detail["deals"]] == ["Fleet tracking rollout"]
    assert detail["deal_count"] == 1

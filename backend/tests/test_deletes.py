from fastapi.testclient import TestClient
from sqlalchemy import Engine, func, select

from app.tables import activities, stage_changes
from conftest import ok


def count(engine: Engine, table) -> int:  # noqa: ANN001
    with engine.connect() as conn:
        return conn.execute(select(func.count()).select_from(table)).scalar_one()


def test_deleting_an_organization_keeps_its_contacts_and_deals(client: TestClient, make_org, make_contact, make_deal) -> None:  # noqa: ANN001
    org = make_org()
    for name in ["A", "B", "C"]:
        make_contact(organization_id=org["id"], name=name)
    make_deal(organization_id=org["id"])
    make_deal(organization_id=org["id"], stage="won", actual_close_date="2026-12-01")
    listed = ok(client.get("/api/organizations"))[0]
    assert (listed["contact_count"], listed["deal_count"]) == (3, 2)  # the dialog's numbers
    assert client.delete(f"/api/organizations/{org['id']}").status_code == 204
    contacts = ok(client.get("/api/contacts"))
    deals = ok(client.get("/api/deals"))
    assert len(contacts) == 3 and all(c["organization_id"] is None for c in contacts)
    assert len(deals) == 2 and all(d["organization_id"] is None for d in deals)


def test_deleting_a_contact(client: TestClient, engine: Engine, make_contact, make_deal, make_activity) -> None:  # noqa: ANN001
    contact = make_contact()
    other = make_contact(name="Other")
    deal = make_deal(main_contact_id=contact["id"])
    make_activity(contact_id=contact["id"])
    make_activity(contact_id=contact["id"], type="call")
    make_activity(contact_id=other["id"])
    make_activity(deal_id=deal["id"])
    row = next(c for c in ok(client.get("/api/contacts")) if c["id"] == contact["id"])
    assert (row["activity_count"], row["deal_count"]) == (2, 1)  # the dialog's numbers (C3)
    assert client.delete(f"/api/contacts/{contact['id']}").status_code == 204
    assert count(engine, activities) == 2  # their own two went; the other contact's and the deal's stay
    kept = ok(client.get(f"/api/deals/{deal['id']}"))
    assert kept["main_contact_id"] is None


def test_deleting_a_deal(client: TestClient, engine: Engine, make_contact, make_deal, make_activity) -> None:  # noqa: ANN001
    contact = make_contact()
    deal = make_deal(main_contact_id=contact["id"])
    ok(client.post(f"/api/deals/{deal['id']}/move", json={"stage": "qualified"}))
    make_activity(deal_id=deal["id"])
    make_activity(deal_id=deal["id"])
    make_activity(contact_id=contact["id"])
    row = ok(client.get("/api/deals"))[0]
    assert row["activity_count"] == 2  # the dialog's number (C3)
    assert client.delete(f"/api/deals/{deal['id']}").status_code == 204
    assert count(engine, activities) == 1
    assert count(engine, stage_changes) == 0
    assert ok(client.get(f"/api/contacts/{contact['id']}"))["deals"] == []
    assert client.delete(f"/api/deals/{deal['id']}").status_code == 404

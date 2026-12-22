import pytest
from fastapi.testclient import TestClient

from conftest import ok


def column(client: TestClient, stage: str) -> list[str]:
    deals = [d for d in ok(client.get("/api/deals")) if d["stage"] == stage]
    return [d["name"] for d in sorted(deals, key=lambda d: d["position"])]


def test_organization_required_when_adding(client: TestClient) -> None:
    reply = client.post("/api/deals", json={"name": "A", "value_cents": 100, "expected_close_date": "2027-01-01"})
    assert reply.status_code == 422
    assert reply.json()["fields"] == {"organization_id": "Choose an organization."}


def test_lost_organization_can_still_be_edited(client: TestClient, make_org, make_deal) -> None:  # noqa: ANN001
    org = make_org()
    deal = make_deal(organization_id=org["id"])
    client.delete(f"/api/organizations/{org['id']}")
    edited = ok(client.patch(f"/api/deals/{deal['id']}", json={"name": "Renamed"}))
    assert (edited["name"], edited["organization_id"]) == ("Renamed", None)


@pytest.mark.parametrize(("stage", "probability"), [("new", 10), ("qualified", 25), ("proposal", 50), ("negotiation", 75)])
def test_add_at_each_open_stage(make_deal, stage: str, probability: int) -> None:  # noqa: ANN001
    deal = make_deal(stage=stage)
    assert (deal["stage"], deal["probability"], deal["actual_close_date"]) == (stage, probability, None)


def test_new_deal_goes_to_the_top_of_its_column(client: TestClient, make_org, make_deal) -> None:  # noqa: ANN001
    org = make_org()
    make_deal(organization_id=org["id"], name="First")
    make_deal(organization_id=org["id"], name="Second")
    make_deal(organization_id=org["id"], name="Third")
    assert column(client, "new") == ["Third", "Second", "First"]


def test_editing_the_stage_puts_it_at_the_top_of_the_new_column(client: TestClient, make_org, make_deal) -> None:  # noqa: ANN001
    org = make_org()
    make_deal(organization_id=org["id"], name="Already there", stage="proposal")
    moving = make_deal(organization_id=org["id"], name="Moving")
    ok(client.patch(f"/api/deals/{moving['id']}", json={"stage": "proposal"}))
    assert column(client, "proposal") == ["Moving", "Already there"]


@pytest.mark.parametrize(("stage", "probability"), [("won", 100), ("lost", 0)])
def test_added_as_closed_needs_the_actual_date(client: TestClient, make_org, stage: str, probability: int) -> None:  # noqa: ANN001
    org = make_org()
    base = {"name": "Closed", "organization_id": org["id"], "value_cents": 100, "stage": stage}
    reply = client.post("/api/deals", json=base)
    assert reply.status_code == 422
    assert "actual_close_date" in reply.json()["fields"]
    reply = client.post("/api/deals", json={**base, "actual_close_date": "2026-12-23"})
    assert reply.json()["fields"]["actual_close_date"] == "The actual close date can't be in the future."
    deal = ok(client.post("/api/deals", json={**base, "actual_close_date": "2026-12-10", "probability": 40}), 201)
    assert (deal["actual_close_date"], deal["expected_close_date"], deal["close_date"], deal["probability"]) == (
        "2026-12-10",
        "2026-12-10",
        "2026-12-10",
        probability,
    )


def test_open_deal_needs_an_expected_date(client: TestClient, make_org) -> None:  # noqa: ANN001
    reply = client.post("/api/deals", json={"name": "A", "organization_id": make_org()["id"], "value_cents": 100})
    assert reply.json()["fields"] == {"expected_close_date": "Enter an expected close date."}


def test_probability_follows_the_stage(client: TestClient, make_deal) -> None:  # noqa: ANN001
    deal = make_deal(probability=35)
    assert deal["probability"] == 35
    # kept while the stage stays
    assert ok(client.patch(f"/api/deals/{deal['id']}", json={"name": "Renamed"}))["probability"] == 35
    # the stage changes: the usual one
    assert ok(client.patch(f"/api/deals/{deal['id']}", json={"stage": "proposal"}))["probability"] == 50
    # a stage change with a chosen probability keeps the chosen one (L6)
    assert ok(client.patch(f"/api/deals/{deal['id']}", json={"stage": "negotiation", "probability": 85}))["probability"] == 85
    # set by hand
    assert ok(client.patch(f"/api/deals/{deal['id']}", json={"probability": 90}))["probability"] == 90
    # Won is always 100, Lost always 0
    won = ok(client.patch(f"/api/deals/{deal['id']}", json={"stage": "won", "probability": 30, "actual_close_date": "2026-12-20"}))
    assert won["probability"] == 100
    assert ok(client.patch(f"/api/deals/{deal['id']}", json={"probability": 50}))["probability"] == 100
    lost = ok(client.patch(f"/api/deals/{deal['id']}", json={"stage": "lost", "actual_close_date": "2026-12-21"}))
    assert lost["probability"] == 0


def test_close_date_column(client: TestClient, make_deal) -> None:  # noqa: ANN001
    open_deal = make_deal(expected_close_date="2027-03-01")
    won = make_deal(stage="won", actual_close_date="2026-11-05")
    rows = {d["id"]: d for d in ok(client.get("/api/deals"))}
    assert rows[open_deal["id"]]["close_date"] == "2027-03-01"
    assert rows[won["id"]]["close_date"] == "2026-11-05"


def test_late_in_the_list_and_on_one_deal(client: TestClient, make_deal) -> None:  # noqa: ANN001
    late = make_deal(expected_close_date="2026-12-21")
    due_today = make_deal(expected_close_date="2026-12-22")
    rows = {d["id"]: d for d in ok(client.get("/api/deals"))}
    assert rows[late["id"]]["is_late"] is True
    assert rows[due_today["id"]]["is_late"] is False
    assert ok(client.get(f"/api/deals/{late['id']}"))["is_late"] is True


def test_one_deal_comes_with_organization_and_main_contact(client: TestClient, make_org, make_contact, make_deal) -> None:  # noqa: ANN001
    org = make_org()
    contact = make_contact(organization_id=org["id"])
    deal = make_deal(organization_id=org["id"], main_contact_id=contact["id"])
    detail = ok(client.get(f"/api/deals/{deal['id']}"))
    assert detail["organization"]["name"] == "Harbor Lane Freight"
    assert detail["main_contact"]["name"] == "Dana Whitfield"
    assert (detail["organization_name"], detail["main_contact_name"]) == ("Harbor Lane Freight", "Dana Whitfield")


def test_main_contact_must_exist(client: TestClient, make_deal) -> None:  # noqa: ANN001
    deal = make_deal()
    reply = client.patch(f"/api/deals/{deal['id']}", json={"main_contact_id": 999})
    assert reply.json()["fields"] == {"main_contact_id": "Choose a contact from the list."}
    assert ok(client.patch(f"/api/deals/{deal['id']}", json={"main_contact_id": None}))["main_contact_id"] is None


def test_value_range_and_cents(client: TestClient, make_org) -> None:  # noqa: ANN001
    org = make_org()
    base = {"name": "A", "organization_id": org["id"], "expected_close_date": "2027-01-01"}
    assert ok(client.post("/api/deals", json={**base, "value_cents": 4_800_050}), 201)["value_cents"] == 4_800_050
    assert client.post("/api/deals", json={**base, "value_cents": 0}).status_code == 201
    assert client.post("/api/deals", json={**base, "value_cents": 100_000_000_000}).status_code == 201
    reply = client.post("/api/deals", json={**base, "value_cents": 100_000_000_001})
    assert reply.json()["fields"] == {"value_cents": "Enter a value from $0 to $1,000,000,000."}
    assert client.post("/api/deals", json={**base, "value_cents": -1}).status_code == 422
    assert client.post("/api/deals", json={**base, "value_cents": 10.5}).json()["fields"] == {"value_cents": "Enter a whole number."}
    assert client.post("/api/deals", json={**base, "value_cents": 100, "probability": 101}).status_code == 422

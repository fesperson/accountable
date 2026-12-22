import logging

import pytest
from fastapi.testclient import TestClient

from app.main import create_app
from conftest import ORIGIN


def test_refused_input_gives_a_message_per_field(client: TestClient, make_org) -> None:  # noqa: ANN001
    reply = client.post("/api/contacts", json={"name": "", "email": "nope", "organization_id": make_org()["id"], "status": "boss"})
    assert reply.status_code == 422
    body = reply.json()
    assert body["message"] == "Check the highlighted fields."
    assert body["fields"] == {
        "name": "Enter a name.",
        "email": "Enter a valid email address, such as name@example.com.",
        "status": "Choose one of the options.",
    }


def test_unknown_fields_are_refused(client: TestClient) -> None:
    reply = client.post("/api/organizations", json={"name": "A", "is_admin": True})
    assert reply.status_code == 422
    assert reply.json()["fields"] == {"is_admin": "This field isn't allowed."}


def test_unreadable_body(client: TestClient) -> None:
    reply = client.post("/api/organizations", content=b"{not json", headers={"Content-Type": "application/json"})
    assert reply.status_code == 422
    assert reply.json()["message"].startswith("The request couldn't be read")
    reply = client.post("/api/organizations", json=["a list"])
    assert reply.status_code == 422


def test_missing_record_and_unknown_address(client: TestClient) -> None:
    reply = client.get("/api/deals/12345")
    assert reply.status_code == 404
    assert reply.json() == {"message": "That deal wasn't found. It may have been deleted.", "fields": {}}
    assert client.get("/api/nothing-here").json() == {"message": "Not found.", "fields": {}}


def test_unexpected_error_gives_a_general_message_and_no_data_in_the_log(
    database_url: str, caplog: pytest.LogCaptureFixture, monkeypatch: pytest.MonkeyPatch
) -> None:
    from app import records

    def broken(*_args, **_kwargs):  # noqa: ANN002, ANN003, ANN202
        raise RuntimeError("secret customer Dana Whitfield dana@harborlane.example")

    monkeypatch.setattr(records, "organization_rows", broken)
    app = create_app(database_url, add_sample_data=False)
    # raise_server_exceptions stays on: if the error reached the server, which logs it with its traceback
    # and message, this request would raise instead of returning the 500
    with TestClient(app, base_url="http://localhost:8000", headers={"Origin": ORIGIN}) as client:
        with caplog.at_level(logging.INFO):
            reply = client.get("/api/organizations")
    assert reply.status_code == 500
    assert reply.json()["message"].startswith("Something went wrong on our side.")
    assert "Dana" not in reply.text
    assert reply.headers["x-frame-options"] == "DENY"
    # caplog.text includes any traceback attached to a record, not only the message
    assert "RuntimeError" in caplog.text
    assert "Dana" not in caplog.text and "harborlane" not in caplog.text
    assert all(r.exc_info is None for r in caplog.records)

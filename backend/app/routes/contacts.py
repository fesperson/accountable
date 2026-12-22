from fastapi import APIRouter, Depends, Response
from sqlalchemy import Connection, Engine, delete, insert, select, update

from .. import records, timeline
from ..errors import invalid, not_found
from ..schemas import ContactCreate, ContactDetail, ContactOut, ContactUpdate, TimelineEntry
from ..tables import contacts, deals, organizations
from .deps import engine

router = APIRouter(prefix="/contacts", tags=["contacts"])


def check_organization(conn: Connection, org_id: int) -> None:
    if conn.execute(select(organizations.c.id).where(organizations.c.id == org_id)).first() is None:
        raise invalid("organization_id", "Choose an organization from the list.")


def _detail(conn: Connection, contact_id: int) -> dict:
    contact = records.one(records.contact_rows(conn, contacts.c.id == contact_id))
    if contact is None:
        raise not_found("contact")
    org_id = contact["organization_id"]
    contact["organization"] = records.one(records.organization_rows(conn, organizations.c.id == org_id)) if org_id else None
    contact["deals"] = records.deal_rows(conn, deals.c.main_contact_id == contact_id)
    return contact


@router.get("", response_model=list[ContactOut])
def list_contacts(db: Engine = Depends(engine)) -> list[dict]:
    with db.connect() as conn:
        return records.contact_rows(conn)


@router.post("", response_model=ContactDetail, status_code=201)
def add_contact(body: ContactCreate, db: Engine = Depends(engine)) -> dict:
    with db.begin() as conn:
        check_organization(conn, body.organization_id)
        contact_id = conn.execute(insert(contacts).values(**body.model_dump())).inserted_primary_key[0]
        return _detail(conn, contact_id)


@router.get("/{contact_id}", response_model=ContactDetail)
def get_contact(contact_id: int, db: Engine = Depends(engine)) -> dict:
    with db.connect() as conn:
        return _detail(conn, contact_id)


@router.patch("/{contact_id}", response_model=ContactDetail)
def change_contact(contact_id: int, body: ContactUpdate, db: Engine = Depends(engine)) -> dict:
    with db.begin() as conn:
        _detail(conn, contact_id)
        changes = body.model_dump(include=body.model_fields_set)
        if "organization_id" in changes:
            check_organization(conn, changes["organization_id"])
        if changes:
            conn.execute(update(contacts).where(contacts.c.id == contact_id).values(**changes))
        return _detail(conn, contact_id)


@router.delete("/{contact_id}", status_code=204)
def delete_contact(contact_id: int, db: Engine = Depends(engine)) -> Response:
    """Deletes their own activities and keeps their deals, without a main contact (K4)."""
    with db.begin() as conn:
        if conn.execute(delete(contacts).where(contacts.c.id == contact_id)).rowcount == 0:
            raise not_found("contact")
    return Response(status_code=204)


@router.get("/{contact_id}/timeline", response_model=list[TimelineEntry])
def contact_timeline(contact_id: int, db: Engine = Depends(engine)) -> list[dict]:
    with db.connect() as conn:
        if conn.execute(select(contacts.c.id).where(contacts.c.id == contact_id)).first() is None:
            raise not_found("contact")
        return timeline.for_contact(conn, contact_id)

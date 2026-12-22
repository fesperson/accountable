from fastapi import APIRouter, Depends, Response
from sqlalchemy import Engine, delete, insert, update

from .. import records
from ..errors import not_found
from ..schemas import OrganizationCreate, OrganizationDetail, OrganizationOut, OrganizationUpdate
from ..tables import contacts, deals, organizations
from .deps import engine

router = APIRouter(prefix="/organizations", tags=["organizations"])


def _detail(conn, org_id: int) -> dict:  # noqa: ANN001
    org = records.one(records.organization_rows(conn, organizations.c.id == org_id))
    if org is None:
        raise not_found("organization")
    org["contacts"] = records.contact_rows(conn, contacts.c.organization_id == org_id)
    org["deals"] = records.deal_rows(conn, deals.c.organization_id == org_id)
    return org


@router.get("", response_model=list[OrganizationOut])
def list_organizations(db: Engine = Depends(engine)) -> list[dict]:
    with db.connect() as conn:
        return records.organization_rows(conn)


@router.post("", response_model=OrganizationDetail, status_code=201)
def add_organization(body: OrganizationCreate, db: Engine = Depends(engine)) -> dict:
    with db.begin() as conn:
        org_id = conn.execute(insert(organizations).values(**body.model_dump())).inserted_primary_key[0]
        return _detail(conn, org_id)


@router.get("/{org_id}", response_model=OrganizationDetail)
def get_organization(org_id: int, db: Engine = Depends(engine)) -> dict:
    with db.connect() as conn:
        return _detail(conn, org_id)


@router.patch("/{org_id}", response_model=OrganizationDetail)
def change_organization(org_id: int, body: OrganizationUpdate, db: Engine = Depends(engine)) -> dict:
    with db.begin() as conn:
        _detail(conn, org_id)
        changes = body.model_dump(include=body.model_fields_set)
        if changes:
            conn.execute(update(organizations).where(organizations.c.id == org_id).values(**changes))
        return _detail(conn, org_id)


@router.delete("/{org_id}", status_code=204)
def delete_organization(org_id: int, db: Engine = Depends(engine)) -> Response:
    """Its contacts and deals are kept, without an organization (O3)."""
    with db.begin() as conn:
        if conn.execute(delete(organizations).where(organizations.c.id == org_id)).rowcount == 0:
            raise not_found("organization")
    return Response(status_code=204)

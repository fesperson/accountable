from fastapi import APIRouter, Depends, Response
from sqlalchemy import Connection, Engine, delete, insert, select, update

from .. import deal_changes, positions, records, rules, timeline
from ..errors import invalid, not_found
from ..schemas import DealCreate, DealDetail, DealMove, DealOut, DealUpdate, TimelineEntry
from ..tables import contacts, deals, organizations
from .contacts import check_organization
from .deps import engine

router = APIRouter(prefix="/deals", tags=["deals"])


def check_contact(conn: Connection, contact_id: int | None) -> None:
    if contact_id is not None and conn.execute(select(contacts.c.id).where(contacts.c.id == contact_id)).first() is None:
        raise invalid("main_contact_id", "Choose a contact from the list.")


def _detail(conn: Connection, deal_id: int) -> dict:
    deal = records.one(records.deal_rows(conn, deals.c.id == deal_id))
    if deal is None:
        raise not_found("deal")
    org_id, contact_id = deal["organization_id"], deal["main_contact_id"]
    deal["organization"] = records.one(records.organization_rows(conn, organizations.c.id == org_id)) if org_id else None
    deal["main_contact"] = records.one(records.contact_rows(conn, contacts.c.id == contact_id)) if contact_id else None
    return deal


@router.get("", response_model=list[DealOut])
def list_deals(db: Engine = Depends(engine)) -> list[dict]:
    with db.connect() as conn:
        return records.deal_rows(conn)


@router.post("", response_model=DealDetail, status_code=201)
def add_deal(body: DealCreate, db: Engine = Depends(engine)) -> dict:
    with db.begin() as conn:
        check_organization(conn, body.organization_id)
        check_contact(conn, body.main_contact_id)
        values = body.model_dump()
        if rules.is_open(body.stage):
            if body.expected_close_date is None:
                raise invalid("expected_close_date", "Enter an expected close date.")
            values["actual_close_date"] = None
            if body.probability is None:
                values["probability"] = rules.usual_probability(body.stage)
        else:
            # Added as Won or Lost: the actual date is in the form, and becomes the expected date too (L9)
            deal_changes.check_actual_close_date(body.stage, body.actual_close_date)
            values["expected_close_date"] = body.actual_close_date
            values["probability"] = rules.usual_probability(body.stage)
        deal_id = conn.execute(insert(deals).values(**values, position=0)).inserted_primary_key[0]
        positions.place(conn, deal_id, body.stage, "top")
        if body.stage == "won" and body.main_contact_id is not None:
            conn.execute(update(contacts).where(contacts.c.id == body.main_contact_id).values(status="customer"))
        return _detail(conn, deal_id)


@router.get("/{deal_id}", response_model=DealDetail)
def get_deal(deal_id: int, db: Engine = Depends(engine)) -> dict:
    with db.connect() as conn:
        return _detail(conn, deal_id)


@router.patch("/{deal_id}", response_model=DealDetail)
def change_deal(deal_id: int, body: DealUpdate, db: Engine = Depends(engine)) -> dict:
    with db.begin() as conn:
        deal = _detail(conn, deal_id)
        changes = body.model_dump(include=body.model_fields_set)
        if "organization_id" in changes:
            check_organization(conn, changes["organization_id"])
        if "main_contact_id" in changes:
            check_contact(conn, changes["main_contact_id"])
        stage = changes.pop("stage", deal["stage"])
        probability = changes.pop("probability", None)
        actual = changes.pop("actual_close_date", None)
        if changes:
            conn.execute(update(deals).where(deals.c.id == deal_id).values(**changes))
        if stage != deal["stage"]:
            # Edited to another stage: the usual probability unless one was chosen, and the top of the new column (L5, L6, P7)
            deal_changes.change_stage(conn, deal_id, stage, actual_close_date=actual, probability=probability, before_id="top")
        else:
            same: dict = {}
            if probability is not None and rules.is_open(stage):
                same["probability"] = probability
            if "actual_close_date" in body.model_fields_set and not rules.is_open(stage):
                deal_changes.check_actual_close_date(stage, actual)
                same["actual_close_date"] = actual
            if same:
                conn.execute(update(deals).where(deals.c.id == deal_id).values(**same))
        return _detail(conn, deal_id)


@router.post("/{deal_id}/move", response_model=DealDetail)
def move_deal(deal_id: int, body: DealMove, db: Engine = Depends(engine)) -> dict:
    """Moves a card: to another column, or to another place in its own (P3)."""
    with db.begin() as conn:
        _detail(conn, deal_id)
        if body.before_id is not None and (body.before_id == deal_id or body.before_id not in positions.ids_in_column(conn, body.stage)):
            raise invalid("before_id", "That card isn't in the column any more. Refresh the page and try again.")
        deal_changes.change_stage(conn, deal_id, body.stage, actual_close_date=body.actual_close_date, before_id=body.before_id)
        return _detail(conn, deal_id)


@router.delete("/{deal_id}", status_code=204)
def delete_deal(deal_id: int, db: Engine = Depends(engine)) -> Response:
    """Deletes its activities and stage history too (L12)."""
    with db.begin() as conn:
        if conn.execute(delete(deals).where(deals.c.id == deal_id)).rowcount == 0:
            raise not_found("deal")
    return Response(status_code=204)


@router.get("/{deal_id}/timeline", response_model=list[TimelineEntry])
def deal_timeline(deal_id: int, db: Engine = Depends(engine)) -> list[dict]:
    with db.connect() as conn:
        if conn.execute(select(deals.c.id).where(deals.c.id == deal_id)).first() is None:
            raise not_found("deal")
        return timeline.for_deal(conn, deal_id)

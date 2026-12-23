from datetime import datetime

from fastapi import APIRouter, Response
from sqlalchemy import Connection, delete, insert, select, update

from .. import config
from ..errors import CHECK_FIELDS, ApiError, invalid, not_found
from ..schemas import ActivityCreate, ActivityOut, ActivityUpdate
from ..tables import activities, contacts, deals
from ..timeline import activity_rows
from .deps import Database

router = APIRouter(prefix="/activities", tags=["activities"])


def check_occurred_at(occurred_at: datetime) -> None:
    if occurred_at.astimezone().date() > config.today():
        raise invalid("occurred_at", "This can't be later than today. Put future work in the follow-up date.")


def _one(conn: Connection, activity_id: int) -> dict:
    rows = activity_rows(conn, activities.c.id == activity_id)
    if not rows:
        raise not_found("activity")
    return rows[0]


@router.post("", response_model=ActivityOut, status_code=201)
def log_activity(body: ActivityCreate, db: Database) -> dict:
    if (body.contact_id is None) == (body.deal_id is None):
        raise ApiError(
            422,
            "An activity belongs to one contact or one deal.",
            {"contact_id": "Choose a contact or a deal, not both."},
        )
    check_occurred_at(body.occurred_at)
    with db.begin() as conn:
        if (
            body.contact_id is not None
            and conn.execute(select(contacts.c.id).where(contacts.c.id == body.contact_id)).first() is None
        ):
            raise invalid("contact_id", "That contact wasn't found. It may have been deleted.")
        if (
            body.deal_id is not None
            and conn.execute(select(deals.c.id).where(deals.c.id == body.deal_id)).first() is None
        ):
            raise invalid("deal_id", "That deal wasn't found. It may have been deleted.")
        values = body.model_dump()
        values["follow_up_done"] = bool(body.follow_up_date and body.follow_up_done)
        activity_id = conn.execute(insert(activities).values(**values).returning(activities.c.id)).scalar_one()
        return _one(conn, activity_id)


@router.patch("/{activity_id}", response_model=ActivityOut)
def change_activity(activity_id: int, body: ActivityUpdate, db: Database) -> dict:
    """Edit, or mark a follow-up done or not done (A2, A6). Stage changes aren't activities, so they can't be changed here (A4)."""
    with db.begin() as conn:
        current = _one(conn, activity_id)
        changes = body.model_dump(include=body.model_fields_set)
        if "occurred_at" in changes:
            check_occurred_at(changes["occurred_at"])
        follow_up_date = changes.get("follow_up_date", current["follow_up_date"])
        done = changes.get("follow_up_done", current["follow_up_done"])
        if changes.get("follow_up_done") and follow_up_date is None:
            raise ApiError(422, CHECK_FIELDS, {"follow_up_done": "Add a follow-up date before marking it done."})
        changes["follow_up_done"] = bool(follow_up_date and done)
        conn.execute(update(activities).where(activities.c.id == activity_id).values(**changes))
        return _one(conn, activity_id)


@router.delete("/{activity_id}", status_code=204)
def delete_activity(activity_id: int, db: Database) -> Response:
    with db.begin() as conn:
        if conn.execute(delete(activities).where(activities.c.id == activity_id)).rowcount == 0:
            raise not_found("activity")
    return Response(status_code=204)

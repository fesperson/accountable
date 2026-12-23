"""The one place a deal changes stage, from the board's move or the edit form. Callers run it in their transaction."""

from datetime import date
from typing import Literal

from sqlalchemy import Connection, insert, select, update

from . import config, positions, rules
from .errors import invalid
from .tables import contacts, deals, stage_changes


def check_actual_close_date(stage: str, actual_close_date: date | None) -> None:
    """Won and Lost need an actual close date, which can't be in the future (L7)."""
    if stage not in rules.CLOSED_STAGES:
        return
    if actual_close_date is None:
        raise invalid("actual_close_date", f"Enter the date the deal was {'won' if stage == 'won' else 'lost'}.")
    if actual_close_date > config.today():
        raise invalid("actual_close_date", "The actual close date can't be in the future.")


def change_stage(
    conn: Connection,
    deal_id: int,
    new_stage: str,
    *,
    actual_close_date: date | None,
    probability: int | None = None,
    before_id: int | None | Literal["top"] = "top",
) -> None:
    deal = conn.execute(select(deals).where(deals.c.id == deal_id)).one()
    old_stage = deal.stage
    if new_stage == old_stage:
        positions.place(conn, deal_id, new_stage, before_id)
        return
    check_actual_close_date(new_stage, actual_close_date)
    if rules.is_open(new_stage):
        new_probability = probability if probability is not None else rules.usual_probability(new_stage)
        new_actual = None
    else:
        new_probability = rules.usual_probability(new_stage)
        new_actual = actual_close_date
    conn.execute(
        update(deals)
        .where(deals.c.id == deal_id)
        .values(stage=new_stage, probability=new_probability, actual_close_date=new_actual)
    )
    positions.place(conn, deal_id, new_stage, before_id)
    conn.execute(
        insert(stage_changes).values(deal_id=deal_id, from_stage=old_stage, to_stage=new_stage, changed_at=config.now())
    )
    if new_stage == "won" and deal.main_contact_id is not None:
        conn.execute(update(contacts).where(contacts.c.id == deal.main_contact_id).values(status="customer"))

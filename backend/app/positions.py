"""A deal's place in its column. Each column is renumbered 0, 1, 2... on every change (P3, P7)."""

from typing import Literal

from sqlalchemy import Connection, bindparam, select, update

from .tables import deals


def place(conn: Connection, deal_id: int, stage: str, before_id: int | None | Literal["top"]) -> None:
    """Put the deal in `stage`'s column: before `before_id`, at the end (None) or at the top."""
    others = [
        row.id
        for row in conn.execute(
            select(deals.c.id)
            .where(deals.c.stage == stage, deals.c.id != deal_id)
            .order_by(deals.c.position, deals.c.id)
        )
    ]
    if before_id == "top":
        index = 0
    elif before_id is None:
        index = len(others)
    else:
        index = others.index(before_id)
    ordered = others[:index] + [deal_id] + others[index:]
    conn.execute(
        update(deals)
        .where(deals.c.id == bindparam("deal_id"))
        .values(position=bindparam("new_position"), updated_at=deals.c.updated_at),
        [{"deal_id": i, "new_position": n} for n, i in enumerate(ordered)],
    )


def ids_in_column(conn: Connection, stage: str) -> list[int]:
    return [
        row.id
        for row in conn.execute(select(deals.c.id).where(deals.c.stage == stage).order_by(deals.c.position, deals.c.id))
    ]

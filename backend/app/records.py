"""Reading organizations, contacts and deals as the API returns them, with linked names and counts."""

from sqlalchemy import ColumnElement, Connection, and_, func, select

from . import config, rules
from .tables import activities, contacts, deals, organizations


def _count(table, *where: ColumnElement):
    return select(func.count()).select_from(table).where(*where).scalar_subquery()


def organization_rows(conn: Connection, *where: ColumnElement) -> list[dict]:
    o = organizations
    query = (
        select(
            o,
            _count(contacts, contacts.c.organization_id == o.c.id).label("contact_count"),
            _count(deals, deals.c.organization_id == o.c.id).label("deal_count"),
            _count(deals, and_(deals.c.organization_id == o.c.id, deals.c.stage.in_(rules.OPEN_STAGES))).label(
                "open_deal_count"
            ),
        )
        .where(*where)
        .order_by(func.lower(o.c.name), o.c.id)
    )
    return [dict(row._mapping) for row in conn.execute(query)]


def contact_rows(conn: Connection, *where: ColumnElement) -> list[dict]:
    c = contacts
    query = (
        select(
            c,
            organizations.c.name.label("organization_name"),
            _count(deals, deals.c.main_contact_id == c.c.id).label("deal_count"),
            _count(activities, activities.c.contact_id == c.c.id).label("activity_count"),
        )
        .select_from(c.outerjoin(organizations, organizations.c.id == c.c.organization_id))
        .where(*where)
        .order_by(func.lower(c.c.name), c.c.id)
    )
    return [dict(row._mapping) for row in conn.execute(query)]


def deal_rows(conn: Connection, *where: ColumnElement) -> list[dict]:
    d = deals
    query = (
        select(
            d,
            organizations.c.name.label("organization_name"),
            contacts.c.name.label("main_contact_name"),
            _count(activities, activities.c.deal_id == d.c.id).label("activity_count"),
        )
        .select_from(
            d.outerjoin(organizations, organizations.c.id == d.c.organization_id).outerjoin(
                contacts, contacts.c.id == d.c.main_contact_id
            )
        )
        .where(*where)
        .order_by(d.c.stage, d.c.position, d.c.id)
    )
    today = config.today()
    rows = []
    for row in conn.execute(query):
        item = dict(row._mapping)
        item["close_date"] = rules.close_date(item["stage"], item["expected_close_date"], item["actual_close_date"])
        item["is_late"] = rules.is_late(item["stage"], item["expected_close_date"], today)
        rows.append(item)
    return rows


def one(rows: list[dict]) -> dict | None:
    return rows[0] if rows else None

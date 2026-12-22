"""Activities and stage changes for a contact or deal, newest first (A3, A5)."""

from sqlalchemy import Connection, ColumnElement, func, or_, select

from . import config, rules
from .tables import activities, contacts, deals, organizations, stage_changes


def activity_rows(conn: Connection, *where: ColumnElement, order_by=None, limit: int | None = None) -> list[dict]:  # noqa: ANN001
    contact_org = organizations.alias("contact_org")
    deal_org = organizations.alias("deal_org")
    query = (
        select(
            activities,
            contacts.c.name.label("contact_name"),
            deals.c.name.label("deal_name"),
            func.coalesce(contact_org.c.name, deal_org.c.name).label("organization_name"),
        )
        .select_from(
            activities.outerjoin(contacts, contacts.c.id == activities.c.contact_id)
            .outerjoin(deals, deals.c.id == activities.c.deal_id)
            .outerjoin(contact_org, contact_org.c.id == contacts.c.organization_id)
            .outerjoin(deal_org, deal_org.c.id == deals.c.organization_id)
        )
        .where(*where)
    )
    if order_by is not None:
        query = query.order_by(*order_by)
    if limit is not None:
        query = query.limit(limit)
    today = config.today()
    rows = []
    for row in conn.execute(query):
        r = row._mapping
        due = r["follow_up_date"]
        rows.append(
            {
                "kind": "activity",
                "id": r["id"],
                "type": r["type"],
                "description": r["description"],
                "occurred_at": r["occurred_at"],
                "follow_up_date": due,
                "follow_up_done": r["follow_up_done"],
                "follow_up_status": rules.follow_up_status(due, today) if due else None,
                "days_away": rules.days_away(due, today) if due else None,
                "contact": {"id": r["contact_id"], "name": r["contact_name"]} if r["contact_id"] else None,
                "deal": {"id": r["deal_id"], "name": r["deal_name"]} if r["deal_id"] else None,
                "organization_name": r["organization_name"],
                "created_at": r["created_at"],
                "updated_at": r["updated_at"],
            }
        )
    return rows


def stage_change_rows(conn: Connection, *where: ColumnElement, limit: int | None = None) -> list[dict]:
    query = (
        select(stage_changes, deals.c.name.label("deal_name"))
        .select_from(stage_changes.join(deals, deals.c.id == stage_changes.c.deal_id))
        .where(*where)
        .order_by(stage_changes.c.changed_at.desc(), stage_changes.c.id.desc())
    )
    if limit is not None:
        query = query.limit(limit)
    return [
        {
            "kind": "stage_change",
            "id": r.id,
            "from_stage": r.from_stage,
            "to_stage": r.to_stage,
            "text": f"Moved from {rules.STAGE_NAMES[r.from_stage]} to {rules.STAGE_NAMES[r.to_stage]}",
            "changed_at": r.changed_at,
            "deal": {"id": r.deal_id, "name": r.deal_name},
        }
        for r in conn.execute(query)
    ]


def when(entry: dict):  # noqa: ANN201
    return entry["occurred_at"] if entry["kind"] == "activity" else entry["changed_at"]


def newest_first(entries: list[dict]) -> list[dict]:
    return sorted(entries, key=lambda e: (when(e), e["kind"] == "stage_change", e["id"]), reverse=True)


def for_deal(conn: Connection, deal_id: int) -> list[dict]:
    return newest_first(activity_rows(conn, activities.c.deal_id == deal_id) + stage_change_rows(conn, stage_changes.c.deal_id == deal_id))


def for_contact(conn: Connection, contact_id: int) -> list[dict]:
    """Their own activities, and those and the stage changes of the deals they're the main contact for now."""
    their_deals = select(deals.c.id).where(deals.c.main_contact_id == contact_id)
    entries = activity_rows(conn, or_(activities.c.contact_id == contact_id, activities.c.deal_id.in_(their_deals)))
    entries += stage_change_rows(conn, stage_changes.c.deal_id.in_(their_deals))
    return newest_first(entries)

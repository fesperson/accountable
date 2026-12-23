"""Every dashboard figure, worked out from the database (D1 to D6)."""

import calendar
from collections import defaultdict
from datetime import date
from typing import TypedDict

from sqlalchemy import Connection, func, select

from . import config, rules
from .tables import activities, contacts, deals, organizations, stage_changes
from .timeline import activity_rows, newest_first, stage_change_rows


class _Month(TypedDict):
    month: str
    label: str
    revenue_cents: int
    count: int


def _month_start(d: date, back: int) -> date:
    index = d.year * 12 + d.month - 1 - back
    return date(index // 12, index % 12 + 1, 1)


def figures(conn: Connection) -> dict:
    today = config.today()
    all_deals = [
        dict(r._mapping)
        for r in conn.execute(
            select(
                deals.c.id,
                deals.c.stage,
                deals.c.value_cents,
                deals.c.probability,
                deals.c.expected_close_date,
                deals.c.actual_close_date,
            )
        )
    ]
    open_deals = [d for d in all_deals if rules.is_open(d["stage"])]
    won = [d for d in all_deals if d["stage"] == "won"]

    # D2: the last 12 months, this one included, by actual close date
    months: list[_Month] = []
    for back in range(11, -1, -1):
        start = _month_start(today, back)
        in_month = [
            d for d in won if (d["actual_close_date"].year, d["actual_close_date"].month) == (start.year, start.month)
        ]
        months.append(
            {
                "month": f"{start.year}-{start.month:02d}",
                "label": calendar.month_abbr[start.month],
                "revenue_cents": sum(d["value_cents"] for d in in_month),
                "count": len(in_month),
            }
        )

    # D3: each open stage
    stages = []
    for stage in rules.OPEN_STAGES:
        in_stage = [d for d in open_deals if d["stage"] == stage]
        stages.append(
            {
                "stage": stage,
                "name": rules.STAGE_NAMES[stage],
                "count": len(in_stage),
                "value_cents": sum(d["value_cents"] for d in in_stage),
                "expected_cents": rules.expected_revenue_cents((d["value_cents"], d["probability"]) for d in in_stage),
            }
        )

    # D4: the funnel. A lost deal counts for the last open stage it was at
    history: dict[int, list[str]] = defaultdict(list)
    lost_ids = [d["id"] for d in all_deals if d["stage"] == "lost"]
    if lost_ids:
        for row in conn.execute(
            select(stage_changes.c.deal_id, stage_changes.c.from_stage)
            .where(stage_changes.c.deal_id.in_(lost_ids))
            .order_by(stage_changes.c.changed_at.desc(), stage_changes.c.id.desc())
        ):
            history[row.deal_id].append(row.from_stage)
    reach: dict[str, list[dict]] = {s: [] for s in rules.FUNNEL_STAGES}
    for d in all_deals:
        for stage in rules.funnel_reach(rules.furthest_stage(d["stage"], history[d["id"]])):
            reach[stage].append(d)
    funnel = [
        {
            "stage": s,
            "name": rules.STAGE_NAMES[s],
            "count": len(reach[s]),
            "value_cents": sum(d["value_cents"] for d in reach[s]),
        }
        for s in rules.FUNNEL_STAGES
    ]

    # D6: follow-ups not done, by date: overdue first, then today's, then upcoming
    follow_ups = activity_rows(
        conn,
        activities.c.follow_up_date.is_not(None),
        activities.c.follow_up_done.is_(False),
        order_by=[activities.c.follow_up_date, activities.c.id],
    )

    # D5: the latest 10 activities and stage changes
    latest = newest_first(
        activity_rows(conn, order_by=[activities.c.occurred_at.desc(), activities.c.id.desc()], limit=10)
        + stage_change_rows(conn, limit=10)
    )[:10]
    recent = [
        {
            "kind": e["kind"],
            "id": e["id"],
            "type": e["type"] if e["kind"] == "activity" else "stage",
            "text": e["description"] if e["kind"] == "activity" else e["text"],
            "at": e["occurred_at"] if e["kind"] == "activity" else e["changed_at"],
            "contact": e.get("contact"),
            "deal": e.get("deal"),
        }
        for e in latest
    ]

    record_count = sum(
        conn.execute(select(func.count()).select_from(t)).scalar_one() for t in (organizations, contacts, deals)
    )
    last_month = _month_start(today, 1)
    return {
        "today": today,
        "open_pipeline_cents": sum(d["value_cents"] for d in open_deals),
        "open_count": len(open_deals),
        "late_count": sum(1 for d in open_deals if rules.is_late(d["stage"], d["expected_close_date"], today)),
        "expected_revenue_cents": rules.expected_revenue_cents(
            (d["value_cents"], d["probability"]) for d in open_deals
        ),
        "won_this_month_cents": months[-1]["revenue_cents"],
        "won_this_month_count": months[-1]["count"],
        "won_last_month_cents": months[-2]["revenue_cents"],
        "last_month_label": calendar.month_name[last_month.month],
        "won_last_12_months_cents": sum(m["revenue_cents"] for m in months),
        "follow_ups_overdue": sum(1 for f in follow_ups if f["follow_up_status"] == "overdue"),
        "follow_ups_due_today": sum(1 for f in follow_ups if f["follow_up_status"] == "today"),
        "months": months,
        "stages": stages,
        "funnel": funnel,
        "recent": recent,
        "follow_ups": follow_ups,
        "record_count": record_count,
    }

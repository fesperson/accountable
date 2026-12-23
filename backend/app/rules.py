"""The business rules that need no database: stages, probabilities, late deals,
follow-ups, expected revenue, the funnel and websites."""

import re
from collections.abc import Iterable
from datetime import date
from urllib.parse import urlsplit

STAGES = ["new", "qualified", "proposal", "negotiation", "won", "lost"]
OPEN_STAGES = ["new", "qualified", "proposal", "negotiation"]
CLOSED_STAGES = ["won", "lost"]
FUNNEL_STAGES = ["new", "qualified", "proposal", "negotiation", "won"]
STAGE_NAMES = {
    "new": "New",
    "qualified": "Qualified",
    "proposal": "Proposal",
    "negotiation": "Negotiation",
    "won": "Won",
    "lost": "Lost",
}
USUAL_PROBABILITY = {"new": 10, "qualified": 25, "proposal": 50, "negotiation": 75, "won": 100, "lost": 0}

CONTACT_STATUSES = ["lead", "qualified", "customer"]
ACTIVITY_TYPES = ["note", "call", "email"]


def is_open(stage: str) -> bool:
    return stage in OPEN_STAGES


def usual_probability(stage: str) -> int:
    return USUAL_PROBABILITY[stage]


def is_late(stage: str, expected_close_date: date | None, today: date) -> bool:
    """An open deal is late from the day after its expected close date (L3)."""
    return is_open(stage) and expected_close_date is not None and today > expected_close_date


def follow_up_status(follow_up_date: date, today: date) -> str:
    if follow_up_date < today:
        return "overdue"
    if follow_up_date == today:
        return "today"
    return "upcoming"


def days_away(follow_up_date: date, today: date) -> int:
    return (follow_up_date - today).days


def expected_revenue_cents(deals: Iterable[tuple[int, int]]) -> int:
    """Value times probability, added up, then rounded once to the nearest cent (half up)."""
    total = sum(value_cents * probability for value_cents, probability in deals)
    return (total + 50) // 100


def close_date(stage: str, expected_close_date: date | None, actual_close_date: date | None) -> date | None:
    """The actual date for Won and Lost, the expected date otherwise (L2)."""
    if stage in CLOSED_STAGES and actual_close_date is not None:
        return actual_close_date
    return expected_close_date


def furthest_stage(stage: str, changes_newest_first: Iterable[str]) -> str:
    """The furthest stage a deal reached, for the funnel (D4, C11).

    `changes_newest_first` holds the `from_stage` of each of the deal's stage changes, newest first.
    """
    if is_open(stage):
        return stage
    if stage == "won":
        return "won"
    for from_stage in changes_newest_first:
        if is_open(from_stage):
            return from_stage
    return "new"


def funnel_reach(furthest: str) -> list[str]:
    """The funnel stages a deal counts for: its furthest one and every one before it."""
    return FUNNEL_STAGES[: FUNNEL_STAGES.index(furthest) + 1]


_SCHEME = re.compile(r"^[a-z][a-z0-9+.\-]*:(?!\d)", re.IGNORECASE)
_HOST = re.compile(r"^[a-z0-9](?:[a-z0-9\-]*[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9\-]*[a-z0-9])?)*$", re.IGNORECASE)


def normalize_website(raw: str | None) -> str | None:
    """`https://` is added if missing, and only `http` and `https` are allowed. Raises ValueError."""
    if raw is None:
        return None
    text = raw.strip()
    if not text:
        return None
    if re.match(r"^https?://", text, re.IGNORECASE):
        url = text
    elif _SCHEME.match(text):
        raise ValueError("Use a web address starting with http:// or https://.")
    else:
        url = "https://" + text
    if any(ch.isspace() for ch in url) or len(url) > 2048:
        raise ValueError("Enter a valid web address, such as example.com.")
    try:
        parts = urlsplit(url)
        host = parts.hostname or ""
        _ = parts.port  # read only because it raises ValueError for a bad port
    except ValueError:
        raise ValueError("Enter a valid web address, such as example.com.") from None
    if parts.scheme.lower() not in ("http", "https") or not _HOST.match(host):
        raise ValueError("Enter a valid web address, such as example.com.")
    return url


_EMAIL = re.compile(r"^[^@\s]+@[^@\s]+\.[^@\s]+$")


def is_valid_email(text: str) -> bool:
    return bool(_EMAIL.match(text)) and len(text) <= 254

"""Settings from environment variables, and the one place "today" comes from."""

import os
from datetime import date, datetime, timezone
from pathlib import Path

REPO_ROOT = Path(__file__).resolve().parents[2]


def database_url() -> str:
    default = f"sqlite:///{(REPO_ROOT / 'data' / 'accountable.db').as_posix()}"
    return os.environ.get("ACCOUNTABLE_DATABASE_URL", default)


def frontend_port() -> int:
    return int(os.environ.get("ACCOUNTABLE_FRONTEND_PORT", "5173"))


def allowed_origins() -> set[str]:
    port = frontend_port()
    return {f"http://localhost:{port}", f"http://127.0.0.1:{port}"}


def today() -> date:
    """Today's date in the computer's own time zone. Tests fix it with ACCOUNTABLE_TODAY."""
    fixed = os.environ.get("ACCOUNTABLE_TODAY")
    if fixed:
        return date.fromisoformat(fixed)
    return datetime.now().astimezone().date()


def now() -> datetime:
    """The current time in UTC. With ACCOUNTABLE_TODAY set, the time of day is kept and the date is fixed."""
    current = datetime.now(timezone.utc)
    fixed = os.environ.get("ACCOUNTABLE_TODAY")
    if fixed:
        local = datetime.now().astimezone()
        d = date.fromisoformat(fixed)
        return local.replace(year=d.year, month=d.month, day=d.day).astimezone(timezone.utc)
    return current

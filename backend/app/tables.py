"""The tables, in SQLAlchemy Core (spec section 6)."""

from datetime import datetime, timezone

from sqlalchemy import (
    BigInteger,
    Boolean,
    CheckConstraint,
    Column,
    Date,
    DateTime,
    ForeignKey,
    Index,
    Integer,
    MetaData,
    String,
    Table,
    Text,
    and_,
    column,
    false,
    or_,
)
from sqlalchemy.types import TypeDecorator

from . import rules


class UTCDateTime(TypeDecorator):
    """A time stored in UTC without a zone, and read back as UTC."""

    impl = DateTime
    cache_ok = True

    def process_bind_param(self, value, dialect):  # noqa: ANN001
        if value is None:
            return None
        if value.tzinfo is None:
            raise ValueError("Times must carry a time zone")
        return value.astimezone(timezone.utc).replace(tzinfo=None)

    def process_result_value(self, value, dialect):  # noqa: ANN001
        if value is None:
            return None
        return value.replace(tzinfo=timezone.utc)


def _utcnow() -> datetime:
    return datetime.now(timezone.utc)


def _timestamps() -> list[Column]:
    return [
        Column("created_at", UTCDateTime(), nullable=False, default=_utcnow),
        Column("updated_at", UTCDateTime(), nullable=False, default=_utcnow, onupdate=_utcnow),
    ]


metadata = MetaData()

MAX_VALUE_CENTS = 1_000_000_000 * 100

organizations = Table(
    "organizations",
    metadata,
    Column("id", Integer, primary_key=True),
    Column("name", String(200), nullable=False),
    Column("website", String(2048)),
    Column("industry", String(100)),
    Column("notes", Text),
    *_timestamps(),
)

contacts = Table(
    "contacts",
    metadata,
    Column("id", Integer, primary_key=True),
    Column("name", String(200), nullable=False),
    Column("email", String(254)),
    Column("phone", String(50)),
    Column("job_title", String(100)),
    Column("organization_id", Integer, ForeignKey("organizations.id", ondelete="SET NULL"), index=True),
    Column("status", String(20), nullable=False, default="lead"),
    *_timestamps(),
    CheckConstraint(column("status").in_(rules.CONTACT_STATUSES), name="ck_contacts_status"),
)

deals = Table(
    "deals",
    metadata,
    Column("id", Integer, primary_key=True),
    Column("name", String(200), nullable=False),
    Column("organization_id", Integer, ForeignKey("organizations.id", ondelete="SET NULL"), index=True),
    Column("main_contact_id", Integer, ForeignKey("contacts.id", ondelete="SET NULL"), index=True),
    Column("stage", String(20), nullable=False, default="new"),
    Column("position", Integer, nullable=False, default=0),
    Column("value_cents", BigInteger, nullable=False),
    Column("probability", Integer, nullable=False),
    Column("expected_close_date", Date, nullable=False),
    Column("actual_close_date", Date),
    *_timestamps(),
    CheckConstraint(column("stage").in_(rules.STAGES), name="ck_deals_stage"),
    CheckConstraint(column("probability").between(0, 100), name="ck_deals_probability"),
    CheckConstraint(column("value_cents").between(0, MAX_VALUE_CENTS), name="ck_deals_value"),
    CheckConstraint(
        or_(
            and_(column("stage").in_(rules.CLOSED_STAGES), column("actual_close_date").is_not(None)),
            and_(column("stage").in_(rules.OPEN_STAGES), column("actual_close_date").is_(None)),
        ),
        name="ck_deals_actual_close_date",
    ),
    Index("ix_deals_stage_position", "stage", "position"),
)

activities = Table(
    "activities",
    metadata,
    Column("id", Integer, primary_key=True),
    Column("contact_id", Integer, ForeignKey("contacts.id", ondelete="CASCADE"), index=True),
    Column("deal_id", Integer, ForeignKey("deals.id", ondelete="CASCADE"), index=True),
    Column("type", String(10), nullable=False),
    Column("description", Text, nullable=False),
    Column("occurred_at", UTCDateTime(), nullable=False),
    Column("follow_up_date", Date),
    Column("follow_up_done", Boolean, nullable=False, default=False),
    *_timestamps(),
    CheckConstraint(column("type").in_(rules.ACTIVITY_TYPES), name="ck_activities_type"),
    CheckConstraint(
        or_(
            and_(column("contact_id").is_not(None), column("deal_id").is_(None)),
            and_(column("contact_id").is_(None), column("deal_id").is_not(None)),
        ),
        name="ck_activities_one_owner",
    ),
    CheckConstraint(
        or_(column("follow_up_date").is_not(None), column("follow_up_done") == false()),
        name="ck_activities_done_needs_date",
    ),
)

stage_changes = Table(
    "stage_changes",
    metadata,
    Column("id", Integer, primary_key=True),
    Column("deal_id", Integer, ForeignKey("deals.id", ondelete="CASCADE"), nullable=False, index=True),
    Column("from_stage", String(20), nullable=False),
    Column("to_stage", String(20), nullable=False),
    Column("changed_at", UTCDateTime(), nullable=False, default=_utcnow),
    CheckConstraint(column("from_stage").in_(rules.STAGES), name="ck_stage_changes_from"),
    CheckConstraint(column("to_stage").in_(rules.STAGES), name="ck_stage_changes_to"),
)

app_state = Table(
    "app_state",
    metadata,
    Column("id", Integer, primary_key=True),
    Column("sample_data_added", Boolean, nullable=False, default=False),
    *_timestamps(),
)

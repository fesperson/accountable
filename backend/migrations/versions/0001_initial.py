"""All six tables.

Revision ID: 0001
Revises:
Create Date: 2026-12-22
"""

import sqlalchemy as sa
from alembic import op

from app.tables import UTCDateTime

revision = "0001"
down_revision = None
branch_labels = None
depends_on = None

STAGES = ["new", "qualified", "proposal", "negotiation", "won", "lost"]
OPEN_STAGES = ["new", "qualified", "proposal", "negotiation"]
CLOSED_STAGES = ["won", "lost"]
c = sa.column


def _timestamps() -> list[sa.Column]:
    return [
        sa.Column("created_at", UTCDateTime(), nullable=False),
        sa.Column("updated_at", UTCDateTime(), nullable=False),
    ]


def upgrade() -> None:
    op.create_table(
        "organizations",
        sa.Column("id", sa.Integer, primary_key=True),
        sa.Column("name", sa.String(200), nullable=False),
        sa.Column("website", sa.String(2048)),
        sa.Column("industry", sa.String(100)),
        sa.Column("notes", sa.Text),
        *_timestamps(),
    )
    op.create_table(
        "contacts",
        sa.Column("id", sa.Integer, primary_key=True),
        sa.Column("name", sa.String(200), nullable=False),
        sa.Column("email", sa.String(254)),
        sa.Column("phone", sa.String(50)),
        sa.Column("job_title", sa.String(100)),
        sa.Column("organization_id", sa.Integer, sa.ForeignKey("organizations.id", ondelete="SET NULL")),
        sa.Column("status", sa.String(20), nullable=False),
        *_timestamps(),
        sa.CheckConstraint(c("status").in_(["lead", "qualified", "customer"]), name="ck_contacts_status"),
    )
    op.create_index("ix_contacts_organization_id", "contacts", ["organization_id"])
    op.create_table(
        "deals",
        sa.Column("id", sa.Integer, primary_key=True),
        sa.Column("name", sa.String(200), nullable=False),
        sa.Column("organization_id", sa.Integer, sa.ForeignKey("organizations.id", ondelete="SET NULL")),
        sa.Column("main_contact_id", sa.Integer, sa.ForeignKey("contacts.id", ondelete="SET NULL")),
        sa.Column("stage", sa.String(20), nullable=False),
        sa.Column("position", sa.Integer, nullable=False),
        sa.Column("value_cents", sa.BigInteger, nullable=False),
        sa.Column("probability", sa.Integer, nullable=False),
        sa.Column("expected_close_date", sa.Date, nullable=False),
        sa.Column("actual_close_date", sa.Date),
        *_timestamps(),
        sa.CheckConstraint(c("stage").in_(STAGES), name="ck_deals_stage"),
        sa.CheckConstraint(c("probability").between(0, 100), name="ck_deals_probability"),
        sa.CheckConstraint(c("value_cents").between(0, 100_000_000_000), name="ck_deals_value"),
        sa.CheckConstraint(
            sa.or_(
                sa.and_(c("stage").in_(CLOSED_STAGES), c("actual_close_date").is_not(None)),
                sa.and_(c("stage").in_(OPEN_STAGES), c("actual_close_date").is_(None)),
            ),
            name="ck_deals_actual_close_date",
        ),
    )
    op.create_index("ix_deals_organization_id", "deals", ["organization_id"])
    op.create_index("ix_deals_main_contact_id", "deals", ["main_contact_id"])
    op.create_index("ix_deals_stage_position", "deals", ["stage", "position"])
    op.create_table(
        "activities",
        sa.Column("id", sa.Integer, primary_key=True),
        sa.Column("contact_id", sa.Integer, sa.ForeignKey("contacts.id", ondelete="CASCADE")),
        sa.Column("deal_id", sa.Integer, sa.ForeignKey("deals.id", ondelete="CASCADE")),
        sa.Column("type", sa.String(10), nullable=False),
        sa.Column("description", sa.Text, nullable=False),
        sa.Column("occurred_at", UTCDateTime(), nullable=False),
        sa.Column("follow_up_date", sa.Date),
        sa.Column("follow_up_done", sa.Boolean, nullable=False),
        *_timestamps(),
        sa.CheckConstraint(c("type").in_(["note", "call", "email"]), name="ck_activities_type"),
        sa.CheckConstraint(
            sa.or_(
                sa.and_(c("contact_id").is_not(None), c("deal_id").is_(None)),
                sa.and_(c("contact_id").is_(None), c("deal_id").is_not(None)),
            ),
            name="ck_activities_one_owner",
        ),
        sa.CheckConstraint(
            sa.or_(c("follow_up_date").is_not(None), c("follow_up_done") == sa.false()),
            name="ck_activities_done_needs_date",
        ),
    )
    op.create_index("ix_activities_contact_id", "activities", ["contact_id"])
    op.create_index("ix_activities_deal_id", "activities", ["deal_id"])
    op.create_table(
        "stage_changes",
        sa.Column("id", sa.Integer, primary_key=True),
        sa.Column("deal_id", sa.Integer, sa.ForeignKey("deals.id", ondelete="CASCADE"), nullable=False),
        sa.Column("from_stage", sa.String(20), nullable=False),
        sa.Column("to_stage", sa.String(20), nullable=False),
        sa.Column("changed_at", UTCDateTime(), nullable=False),
        sa.CheckConstraint(c("from_stage").in_(STAGES), name="ck_stage_changes_from"),
        sa.CheckConstraint(c("to_stage").in_(STAGES), name="ck_stage_changes_to"),
    )
    op.create_index("ix_stage_changes_deal_id", "stage_changes", ["deal_id"])
    op.create_table(
        "app_state",
        sa.Column("id", sa.Integer, primary_key=True),
        sa.Column("sample_data_added", sa.Boolean, nullable=False),
        *_timestamps(),
    )


def downgrade() -> None:
    for name in ["app_state", "stage_changes", "activities", "deals", "contacts", "organizations"]:
        op.drop_table(name)

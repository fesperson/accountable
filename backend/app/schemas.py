"""What the API accepts and returns. Every request model refuses unknown fields."""

from datetime import date, datetime
from typing import Annotated, Literal

from pydantic import AfterValidator, AwareDatetime, BaseModel, BeforeValidator, ConfigDict, Field, StringConstraints
from pydantic_core import PydanticCustomError

from . import rules

Stage = Literal["new", "qualified", "proposal", "negotiation", "won", "lost"]
ContactStatus = Literal["lead", "qualified", "customer"]
ActivityType = Literal["note", "call", "email"]


def _blank_to_none(value: object) -> object:
    if isinstance(value, str) and not value.strip():
        return None
    return value


def _website(value: str | None) -> str | None:
    try:
        return rules.normalize_website(value)
    except ValueError as exc:
        raise PydanticCustomError("invalid", str(exc)) from None


def _email(value: str | None) -> str | None:
    if value is not None and not rules.is_valid_email(value):
        raise PydanticCustomError("invalid", "Enter a valid email address, such as name@example.com.")
    return value


def _text(max_length: int) -> type[str]:
    return Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=max_length)]


def _optional_text(max_length: int):  # noqa: ANN202
    return Annotated[
        Annotated[str, StringConstraints(strip_whitespace=True, max_length=max_length)] | None,
        BeforeValidator(_blank_to_none),
    ]


Name = _text(200)
Description = _text(5000)
Website = Annotated[str | None, BeforeValidator(_blank_to_none), AfterValidator(_website)]
Email = Annotated[
    Annotated[str, StringConstraints(strip_whitespace=True)] | None, BeforeValidator(_blank_to_none), AfterValidator(_email)
]
Probability = Annotated[int, Field(ge=0, le=100, strict=False)]
ValueCents = Annotated[int, Field(ge=0, le=1_000_000_000 * 100)]
Id = Annotated[int, Field(ge=1)]


class Request(BaseModel):
    model_config = ConfigDict(extra="forbid")


# Organizations


class OrganizationCreate(Request):
    name: Name
    website: Website = None
    industry: _optional_text(100) = None
    notes: _optional_text(5000) = None


class OrganizationUpdate(Request):
    name: Name = None  # type: ignore[assignment]
    website: Website = None
    industry: _optional_text(100) = None
    notes: _optional_text(5000) = None


# Contacts


class ContactCreate(Request):
    name: Name
    email: Email = None
    phone: _optional_text(50) = None
    job_title: _optional_text(100) = None
    organization_id: Id
    status: ContactStatus = "lead"


class ContactUpdate(Request):
    name: Name = None  # type: ignore[assignment]
    email: Email = None
    phone: _optional_text(50) = None
    job_title: _optional_text(100) = None
    organization_id: Id = None  # type: ignore[assignment]
    status: ContactStatus = None  # type: ignore[assignment]


# Deals


class DealCreate(Request):
    name: Name
    organization_id: Id
    main_contact_id: Id | None = None
    stage: Stage = "new"
    value_cents: ValueCents
    probability: Probability | None = None
    expected_close_date: date | None = None
    actual_close_date: date | None = None


class DealUpdate(Request):
    name: Name = None  # type: ignore[assignment]
    organization_id: Id = None  # type: ignore[assignment]
    main_contact_id: Id | None = None
    stage: Stage = None  # type: ignore[assignment]
    value_cents: ValueCents = None  # type: ignore[assignment]
    probability: Probability = None  # type: ignore[assignment]
    expected_close_date: date = None  # type: ignore[assignment]
    actual_close_date: date | None = None


class DealMove(Request):
    stage: Stage
    before_id: Id | None = None
    actual_close_date: date | None = None


# Activities


class ActivityCreate(Request):
    contact_id: Id | None = None
    deal_id: Id | None = None
    type: ActivityType
    description: Description
    occurred_at: AwareDatetime
    follow_up_date: date | None = None
    follow_up_done: bool = False


class ActivityUpdate(Request):
    type: ActivityType = None  # type: ignore[assignment]
    description: Description = None  # type: ignore[assignment]
    occurred_at: AwareDatetime = None  # type: ignore[assignment]
    follow_up_date: date | None = None
    follow_up_done: bool = None  # type: ignore[assignment]


# Replies


class Ref(BaseModel):
    id: int
    name: str


class OrganizationOut(BaseModel):
    id: int
    name: str
    website: str | None
    industry: str | None
    notes: str | None
    contact_count: int
    deal_count: int
    open_deal_count: int
    created_at: datetime
    updated_at: datetime


class ContactOut(BaseModel):
    id: int
    name: str
    email: str | None
    phone: str | None
    job_title: str | None
    organization_id: int | None
    organization_name: str | None
    status: ContactStatus
    deal_count: int
    activity_count: int
    created_at: datetime
    updated_at: datetime


class DealOut(BaseModel):
    id: int
    name: str
    organization_id: int | None
    organization_name: str | None
    main_contact_id: int | None
    main_contact_name: str | None
    stage: Stage
    position: int
    value_cents: int
    probability: int
    expected_close_date: date
    actual_close_date: date | None
    close_date: date
    is_late: bool
    activity_count: int
    created_at: datetime
    updated_at: datetime


class OrganizationDetail(OrganizationOut):
    contacts: list[ContactOut]
    deals: list[DealOut]


class ContactDetail(ContactOut):
    organization: OrganizationOut | None
    deals: list[DealOut]


class DealDetail(DealOut):
    organization: OrganizationOut | None
    main_contact: ContactOut | None


class ActivityOut(BaseModel):
    kind: Literal["activity"] = "activity"
    id: int
    type: ActivityType
    description: str
    occurred_at: datetime
    follow_up_date: date | None
    follow_up_done: bool
    follow_up_status: Literal["overdue", "today", "upcoming"] | None
    days_away: int | None
    contact: Ref | None
    deal: Ref | None
    organization_name: str | None
    created_at: datetime
    updated_at: datetime


class StageChangeOut(BaseModel):
    kind: Literal["stage_change"] = "stage_change"
    id: int
    from_stage: Stage
    to_stage: Stage
    text: str
    changed_at: datetime
    deal: Ref


TimelineEntry = Annotated[ActivityOut | StageChangeOut, Field(discriminator="kind")]


class StageInfo(BaseModel):
    id: Stage
    name: str
    probability: int
    open: bool


class StagesOut(BaseModel):
    stages: list[StageInfo]
    today: date


class MonthFigure(BaseModel):
    month: str
    label: str
    revenue_cents: int
    count: int


class StageFigure(BaseModel):
    stage: Stage
    name: str
    count: int
    value_cents: int
    expected_cents: int


class FunnelFigure(BaseModel):
    stage: Stage
    name: str
    count: int
    value_cents: int


class RecentEntry(BaseModel):
    kind: Literal["activity", "stage_change"]
    id: int
    type: str
    text: str
    at: datetime
    contact: Ref | None
    deal: Ref | None


class DashboardOut(BaseModel):
    today: date
    open_pipeline_cents: int
    open_count: int
    late_count: int
    expected_revenue_cents: int
    won_this_month_cents: int
    won_this_month_count: int
    won_last_month_cents: int
    last_month_label: str
    won_last_12_months_cents: int
    follow_ups_overdue: int
    follow_ups_due_today: int
    months: list[MonthFigure]
    stages: list[StageFigure]
    funnel: list[FunnelFigure]
    recent: list[RecentEntry]
    follow_ups: list[ActivityOut]
    record_count: int

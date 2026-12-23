from datetime import date

import pytest
from app import rules

TODAY = date(2026, 12, 22)


@pytest.mark.parametrize(
    ("stage", "probability"),
    [("new", 10), ("qualified", 25), ("proposal", 50), ("negotiation", 75), ("won", 100), ("lost", 0)],
)
def test_usual_probability(stage: str, probability: int) -> None:
    assert rules.usual_probability(stage) == probability


def test_late_from_the_day_after_the_expected_date() -> None:
    assert not rules.is_late("proposal", date(2026, 12, 22), TODAY)
    assert rules.is_late("proposal", date(2026, 12, 21), TODAY)
    assert not rules.is_late("new", date(2027, 1, 5), TODAY)


@pytest.mark.parametrize("stage", ["won", "lost"])
def test_closed_deals_are_never_late(stage: str) -> None:
    assert not rules.is_late(stage, date(2026, 1, 1), TODAY)


def test_follow_up_status_and_days_away() -> None:
    assert rules.follow_up_status(date(2026, 12, 16), TODAY) == "overdue"
    assert rules.follow_up_status(TODAY, TODAY) == "today"
    assert rules.follow_up_status(date(2026, 12, 24), TODAY) == "upcoming"
    assert rules.days_away(date(2026, 12, 16), TODAY) == -6
    assert rules.days_away(date(2026, 12, 24), TODAY) == 2


def test_expected_revenue_is_rounded_once_at_the_end() -> None:
    # Three deals of 1 cent at 50%: rounding each would give 3 cents, rounding once gives 2 (1.5 rounded half up)
    assert rules.expected_revenue_cents([(1, 50), (1, 50), (1, 50)]) == 2
    # Rounding each down would give 0, rounding once gives 1
    assert rules.expected_revenue_cents([(1, 25), (1, 25), (1, 25)]) == 1
    assert rules.expected_revenue_cents([(2_600_000, 85), (4_350_000, 75)]) == 2_210_000 + 3_262_500
    assert rules.expected_revenue_cents([]) == 0


def test_close_date_is_actual_for_closed_deals() -> None:
    assert rules.close_date("won", date(2026, 12, 1), date(2026, 11, 20)) == date(2026, 11, 20)
    assert rules.close_date("lost", date(2026, 12, 1), date(2026, 11, 20)) == date(2026, 11, 20)
    assert rules.close_date("proposal", date(2026, 12, 1), None) == date(2026, 12, 1)


def test_furthest_stage() -> None:
    assert rules.furthest_stage("proposal", []) == "proposal"
    assert rules.furthest_stage("won", ["negotiation", "proposal"]) == "won"
    # Lost from Negotiation, newest change first
    assert rules.furthest_stage("lost", ["negotiation", "proposal", "new"]) == "negotiation"
    # Lost after being won and reopened: the last open stage counts
    assert rules.furthest_stage("lost", ["won", "qualified", "new"]) == "qualified"
    # Added as Lost
    assert rules.furthest_stage("lost", []) == "new"
    assert rules.funnel_reach("proposal") == ["new", "qualified", "proposal"]
    assert rules.funnel_reach("won") == ["new", "qualified", "proposal", "negotiation", "won"]


@pytest.mark.parametrize(
    ("given", "saved"),
    [
        ("harborlane.example", "https://harborlane.example"),
        ("  www.harborlane.example/about ", "https://www.harborlane.example/about"),
        ("http://harborlane.example", "http://harborlane.example"),
        ("HTTPS://harborlane.example", "HTTPS://harborlane.example"),
        ("harborlane.example:8080", "https://harborlane.example:8080"),
        ("", None),
        (None, None),
    ],
)
def test_website_rule_accepts(given: str | None, saved: str | None) -> None:
    assert rules.normalize_website(given) == saved


@pytest.mark.parametrize(
    "given",
    [
        "javascript:alert(1)",
        "JavaScript:alert(1)",
        "ftp://files.example",
        "data:text/html,hi",
        "harbor lane.example",
        "https://",
        "https://bad_host.example",
    ],
)
def test_website_rule_refuses(given: str) -> None:
    with pytest.raises(ValueError):
        rules.normalize_website(given)


def test_email_check() -> None:
    assert rules.is_valid_email("dana@harborlane.example")
    assert not rules.is_valid_email("dana@")
    assert not rules.is_valid_email("dana harborlane.example")

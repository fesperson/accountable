"""The sample data (spec section 6), and emptying the app.

The records are the same every time apart from their dates, which are set relative to today, so the
data looks current whenever it's seeded (C7). Companies and people are invented: web and email
addresses end in .example and phone numbers use 555-01xx.
"""

import calendar
import random
from datetime import UTC, date, datetime, time, timedelta
from itertools import pairwise

from sqlalchemy import Connection, Engine, delete, insert, select, update

from . import config, rules
from .tables import activities, app_state, contacts, deals, organizations, stage_changes

# Organization, industry, web name, notes
ORGANIZATIONS = [
    (
        "Harbor Lane Freight",
        "Logistics",
        "harborlane",
        "Family-run haulier with 40 trucks. Renewal talks every autumn.",
    ),
    ("Fernbank Clinics", "Healthcare", "fernbankclinics", "Four clinics across the county. Buying is done centrally."),
    ("Redmill Packaging", "Manufacturing", "redmillpackaging", None),
    ("Larkspur Hotels", "Hospitality", "larkspurhotels", "Six hotels. The IT lead also looks after guest Wi-Fi."),
    ("Oakhollow Schools", "Education", "oakhollow", "Trust of three schools. Budgets are set in spring."),
    ("Granary Row Market", "Food and drink", "granaryrow", None),
    (
        "Lowell Street Bakery",
        "Food and drink",
        "lowellstreetbakery",
        "Small, fast decisions. The owner signs everything.",
    ),
    ("Stonebridge Logistics", "Logistics", "stonebridgelogistics", None),
    ("Northgate Veterinary", "Healthcare", "northgatevets", None),
    ("Saltmarsh Brewing", "Food and drink", "saltmarshbrewing", "Opening a tap room next year."),
    (
        "Cedar Row Credit Union",
        "Professional services",
        "cedarrow",
        "Eight branches. Security reviews take about a month.",
    ),
    ("Bluestem Architects", "Professional services", "bluestem", None),
    ("Meadowlark Farms", "Food and drink", "meadowlarkfarms", None),
    ("Kestrel Robotics", "Manufacturing", "kestrelrobotics", "Fast-growing. Prefers trials before buying."),
    ("Quarry Road Builders", "Construction", "quarryroad", None),
    ("Juniper Vale Legal", "Professional services", "junipervale", None),
    ("Copperfield Foods", "Food and drink", "copperfieldfoods", "Two factories. Food safety is their first question."),
    ("Maple Court Care", "Healthcare", "maplecourt", None),
    ("Tidewell Marine", "Logistics", "tidewell", "Moving offices to the new dock in the spring."),
    ("Pinecrest Dental Group", "Healthcare", "pinecrestdental", None),
    ("Ironwood Fabrication", "Manufacturing", "ironwood", "Plant lead wants hourly figures on the shop floor."),
    ("Silverline Textiles", "Manufacturing", "silverlinetextiles", None),
    ("Windrose Travel", "Hospitality", "windrosetravel", None),
    ("Brightwater Spas", "Hospitality", "brightwaterspas", None),
    ("Ashgrove Interiors", "Professional services", "ashgrove", None),
]

FIRST_NAMES = [
    "Dana",
    "Sam",
    "Priya",
    "Marcus",
    "Elena",
    "Tomás",
    "Grace",
    "Owen",
    "Aisha",
    "Henrik",
    "Lucy",
    "Kofi",
    "Mei",
    "Rafael",
    "Nora",
    "Felipe",
    "Hannah",
    "Isaac",
    "Leila",
    "Connor",
    "Yuki",
    "Gabriel",
    "Ruth",
    "Anil",
    "Sofia",
    "Declan",
    "Amara",
    "Viktor",
    "Chloe",
    "Mateo",
]
LAST_NAMES = [
    "Whitfield",
    "Okafor",
    "Raman",
    "Bell",
    "Novak",
    "Reyes",
    "Lindqvist",
    "Hart",
    "Mensah",
    "Brennan",
    "Castillo",
    "Achterberg",
    "Sato",
    "Doyle",
    "Abara",
    "Kowalski",
    "Patel",
    "Moreau",
    "Fischer",
    "Quinn",
    "Haddad",
    "Larsen",
    "Ortega",
    "Nakamura",
    "Ellison",
    "Byrne",
    "Osei",
    "Varga",
    "Duval",
    "Iqbal",
]
JOB_TITLES = [
    "Operations director",
    "Office manager",
    "IT lead",
    "Finance director",
    "Owner",
    "Practice manager",
    "Head of facilities",
    "Procurement manager",
    "General manager",
    "Plant manager",
    "Managing partner",
    "Head of IT",
    "Site manager",
    "Chief executive",
    None,
]

# Open deals: stage, name, organization, value in dollars, days until the expected close, probability if set by hand
OPEN_DEALS = [
    ("new", "Fleet tracking rollout", "Harbor Lane Freight", 64000, 68, None),
    ("new", "Patient check-in kiosks", "Fernbank Clinics", 38500, 82, None),
    ("new", "Support contract 2027", "Redmill Packaging", 18000, 41, None),
    ("new", "Booking system upgrade", "Larkspur Hotels", 52000, 75, 20),
    ("new", "Classroom network refresh", "Oakhollow Schools", 46000, 90, None),
    ("new", "Stock control setup", "Granary Row Market", 21500, -4, None),
    ("new", "Card payments switch", "Lowell Street Bakery", 7800, 33, None),
    ("qualified", "Warehouse scanners", "Stonebridge Logistics", 58000, 47, None),
    ("qualified", "Records migration", "Northgate Veterinary", 24500, 29, None),
    ("qualified", "Tap room point of sale", "Saltmarsh Brewing", 16800, -9, None),
    ("qualified", "Branch network refresh", "Cedar Row Credit Union", 83000, 64, None),
    ("qualified", "Design studio storage", "Bluestem Architects", 31000, 38, 35),
    ("qualified", "Harvest planning tools", "Meadowlark Farms", 27500, 55, None),
    ("proposal", "Robot cell monitoring", "Kestrel Robotics", 96000, 36, None),
    ("proposal", "Site safety tablets", "Quarry Road Builders", 34000, -6, None),
    ("proposal", "Guest Wi-Fi, 6 sites", "Larkspur Hotels", 47500, 24, None),
    ("proposal", "Case files archive", "Juniper Vale Legal", 28000, 18, 60),
    ("proposal", "Cold chain sensors", "Copperfield Foods", 61000, 44, None),
    ("proposal", "Care rota system", "Maple Court Care", 39500, 31, None),
    ("negotiation", "Dockside office move", "Tidewell Marine", 72000, 11, None),
    ("negotiation", "Annual service plan", "Pinecrest Dental Group", 26000, 8, 85),
    ("negotiation", "Production line dashboards", "Ironwood Fabrication", 88000, 16, None),
    ("negotiation", "Online trade orders", "Silverline Textiles", 43500, -2, None),
    ("negotiation", "Trip planning portal", "Windrose Travel", 35000, 22, None),
]

# Won deals: months ago, day of the month, name, organization, value in dollars. Newest first.
WON_DEALS = [
    (0, 17, "Delivery routing", "Harbor Lane Freight", 54000),
    (0, 10, "Reception screens", "Brightwater Spas", 19500),
    (0, 3, "Oven line sensors", "Copperfield Foods", 45000),
    (1, 25, "Office network", "Juniper Vale Legal", 38000),
    (1, 18, "Barcode labels", "Redmill Packaging", 22500),
    (1, 12, "Reservations link", "Windrose Travel", 31000),
    (1, 4, "Yard cameras", "Stonebridge Logistics", 50500),
    (2, 29, "Loan desk tablets", "Cedar Row Credit Union", 41000),
    (2, 22, "Site plans viewer", "Bluestem Architects", 17500),
    (2, 16, "Welding bay monitors", "Ironwood Fabrication", 36000),
    (2, 9, "Brew log system", "Saltmarsh Brewing", 12000),
    (2, 2, "Parts catalogue", "Kestrel Robotics", 28500),
    (3, 24, "Clinic phones", "Fernbank Clinics", 26500),
    (3, 15, "Showroom displays", "Ashgrove Interiors", 18000),
    (3, 7, "Room controls", "Larkspur Hotels", 44000),
    (4, 27, "Crop records", "Meadowlark Farms", 15500),
    (4, 19, "Tender tracker", "Quarry Road Builders", 29000),
    (4, 6, "Parent portal", "Oakhollow Schools", 34000),
    (5, 30, "Berth scheduling", "Tidewell Marine", 47000),
    (5, 21, "Fabric stock count", "Silverline Textiles", 21000),
    (5, 14, "Shelf pricing", "Granary Row Market", 16500),
    (5, 8, "X-ray storage", "Pinecrest Dental Group", 24000),
    (6, 26, "Nurse call upgrade", "Maple Court Care", 32500),
    (6, 11, "Van trackers", "Stonebridge Logistics", 25500),
    (7, 28, "Pet records", "Northgate Veterinary", 19000),
    (7, 17, "Packing line scales", "Redmill Packaging", 36500),
    (7, 5, "Order screens", "Lowell Street Bakery", 8500),
    (8, 22, "Legal document store", "Juniper Vale Legal", 27000),
    (8, 9, "Pallet counting", "Harbor Lane Freight", 22000),
    (9, 27, "Treatment diary", "Brightwater Spas", 14500),
    (9, 18, "Robot arm alerts", "Kestrel Robotics", 39000),
    (9, 4, "Allergen labels", "Copperfield Foods", 17500),
    (10, 12, "Member kiosks", "Cedar Row Credit Union", 33000),
    (11, 26, "Drawing archive", "Bluestem Architects", 18500),
    (11, 14, "Tour quotes", "Windrose Travel", 24500),
]

# Lost deals: the last open stage each reached, months ago, day, name, organization, value in dollars
LOST_DEALS = [
    ("proposal", 0, 8, "Conveyor sensors", "Redmill Packaging", 42000),
    ("negotiation", 1, 20, "Lobby screens", "Larkspur Hotels", 23500),
    ("qualified", 1, 6, "Staff rota app", "Lowell Street Bakery", 6500),
    ("proposal", 2, 14, "Library catalogue", "Oakhollow Schools", 28000),
    ("new", 3, 29, "Print server", "Ashgrove Interiors", 9000),
    ("qualified", 3, 3, "Mooring sensors", "Tidewell Marine", 37000),
    ("proposal", 5, 17, "Loyalty cards", "Granary Row Market", 19500),
    ("negotiation", 6, 19, "Cutting room cameras", "Silverline Textiles", 31500),
    ("qualified", 7, 9, "Grain store alarms", "Meadowlark Farms", 14000),
    ("proposal", 8, 2, "Welding training", "Ironwood Fabrication", 26000),
    ("new", 10, 23, "Spa music system", "Brightwater Spas", 5500),
]

# Days since the last stage change, for the deals whose change shows in recent activity, with the time of day
RECENT_STAGE_CHANGES = {
    "Online trade orders": (0, time(9, 40)),
    "Care rota system": (2, time(14, 20)),
    "Records migration": (5, time(15, 30)),
}

# The time of day a won deal closed, where it shows in recent activity above another entry from that day
RECENT_WIN_TIMES = {"Delivery routing": time(16, 30)}

# Follow-ups not yet done: type, description, deal they belong to, days from today
FOLLOW_UPS = [
    ("call", "Call back about the revised site safety quote", "Site safety tablets", -6),
    ("email", "Send the signed order form for the trade portal", "Online trade orders", -4),
    ("call", "Check whether the tap room dates have moved", "Tap room point of sale", -3),
    ("note", "Confirm the shelf count with the store manager", "Stock control setup", -1),
    ("call", "Agree the service plan start date", "Annual service plan", 0),
    ("email", "Send office move floor plans", "Dockside office move", 0),
    ("call", "Walk through the archive proposal", "Case files archive", 1),
    ("email", "Share pricing for six hotel sites", "Guest Wi-Fi, 6 sites", 2),
    ("call", "Review dashboard layout with the plant lead", "Production line dashboards", 3),
    ("note", "Prepare the branch survey", "Branch network refresh", 8),
    ("email", "Send sensor trial results", "Cold chain sensors", 9),
    ("call", "Plan the scanner pilot", "Warehouse scanners", 10),
    ("call", "Discuss the rota system contract", "Care rota system", 11),
    ("email", "Follow up on the portal demo", "Trip planning portal", 13),
]

# The latest entries in recent activity: type, description, deal, days ago, time of day
RECENT_ACTIVITIES = [
    ("call", "Went through the floor plan changes", "Dockside office move", 1, time(16, 15)),
    ("email", "Sent pricing for three storage options", "Design studio storage", 1, time(11, 5)),
    ("note", "Plant lead wants hourly figures, not daily", "Production line dashboards", 2, time(9, 30)),
    ("call", "Agreed a two-week sensor trial", "Cold chain sensors", 3, time(15, 0)),
    ("email", "Sent the service plan for signature", "Annual service plan", 4, time(10, 45)),
    ("note", "Budget is approved from January", "Robot cell monitoring", 5, time(13, 10)),
]

NOTES = [
    "Budget is set for next quarter",
    "Wants to see a reference customer first",
    "Decision is with the operations director",
    "Prefers to start with one site, then roll out",
    "Asked for a fixed monthly price",
    "Their current supplier's contract ends in March",
    "Security review needed before signing",
    "Happy with the trial so far",
    "Keen, but waiting on the board",
    "Needs it working before the busy season",
]
CALLS = [
    "Discussed timings for the rollout",
    "Walked through the proposal",
    "Checked in after the demo",
    "Went through their questions on support",
    "Talked about adding a second site",
    "Agreed next steps with the finance team",
    "Introductory call about their plans",
    "Talked through the installation weekend",
]
EMAILS = [
    "Sent the revised quote",
    "Shared a case study from a similar company",
    "Sent the meeting notes",
    "Sent the contract for review",
    "Sent the onboarding checklist",
    "Replied to questions about data storage",
    "Sent the trial results",
    "Sent a summary of the options",
]
TEXTS = {"note": NOTES, "call": CALLS, "email": EMAILS}

STATUS_FOR_OPEN = {"new": "lead", "qualified": "qualified", "proposal": "qualified", "negotiation": "qualified"}


class Builder:
    """Collects rows with explicit ids, then inserts them in one transaction."""

    def __init__(self, today: date, now: datetime, seed: int = 20261222) -> None:
        self.today = today
        self.now_local = now.astimezone()
        self.rng = random.Random(seed)
        self.orgs: list[dict] = []
        self.contacts: list[dict] = []
        self.deals: list[dict] = []
        self.changes: list[dict] = []
        self.activities: list[dict] = []

    # Dates

    def at(self, day: date, at: time) -> datetime:
        """A local date and time, as UTC, never later than now."""
        local = datetime.combine(day, at).astimezone()
        if local > self.now_local:
            local = self.now_local - timedelta(minutes=5)
        return local.astimezone(UTC)

    def days(self, n: int) -> date:
        return self.today + timedelta(days=n)

    def month_day(self, months_ago: int, day: int) -> date:
        """A day in an earlier month. In this month, it keeps its distance from the 20th, the mockup's today."""
        if months_ago == 0:
            return max(self.today.replace(day=1), self.today - timedelta(days=max(0, 20 - day)))
        index = self.today.year * 12 + self.today.month - 1 - months_ago
        year, month = index // 12, index % 12 + 1
        return date(year, month, min(day, calendar.monthrange(year, month)[1]))

    def work_time(self) -> time:
        return time(self.rng.randint(8, 17), self.rng.choice([0, 5, 10, 15, 20, 30, 40, 45, 50]))

    # Records

    def add_org(self, name: str, industry: str, web: str, notes: str | None, created: date) -> dict:
        org = {
            "id": len(self.orgs) + 1,
            "name": name,
            "website": f"https://www.{web}.example",
            "industry": industry,
            "notes": notes,
            "created_at": self.at(created, self.work_time()),
        }
        org["updated_at"] = org["created_at"]
        self.orgs.append(org)
        return org

    def add_contact(
        self, name: str, org: dict, title: str | None, status: str, phone_number: int, created: date
    ) -> dict:
        first, last = name.split(" ", 1)
        web = org["website"].removeprefix("https://www.")
        contact = {
            "id": len(self.contacts) + 1,
            "name": name,
            "email": f"{first.lower()}.{last.lower()}@{web}".replace("á", "a"),
            "phone": f"(555) 555-01{phone_number % 100:02d}",
            "job_title": title,
            "organization_id": org["id"],
            "status": status,
            "created_at": self.at(created, self.work_time()),
        }
        contact["updated_at"] = contact["created_at"]
        self.contacts.append(contact)
        return contact

    def add_deal(
        self,
        name: str,
        org: dict,
        contact: dict | None,
        stage: str,
        value_dollars: int,
        expected: date,
        actual: date | None,
        probability: int | None,
        path: list[str],
        last_change: datetime,
    ) -> dict:
        """`path` is every stage the deal was at, in order, ending with `stage`."""
        deal = {
            "id": len(self.deals) + 1,
            "name": name,
            "organization_id": org["id"],
            "main_contact_id": contact["id"] if contact else None,
            "stage": stage,
            "position": 0,
            "value_cents": value_dollars * 100,
            "probability": probability if probability is not None else rules.usual_probability(stage),
            "expected_close_date": expected,
            "actual_close_date": actual,
        }
        # Stage changes, working back from the last one, a week or few apart
        when = last_change
        times = [when]
        for _ in range(len(path) - 2):
            when = when - timedelta(days=self.rng.randint(6, 24), hours=self.rng.randint(-3, 3))
            times.append(when)
        times.reverse()
        for (from_stage, to_stage), changed_at in zip(pairwise(path), times):
            self.changes.append(
                {
                    "id": len(self.changes) + 1,
                    "deal_id": deal["id"],
                    "from_stage": from_stage,
                    "to_stage": to_stage,
                    "changed_at": changed_at,
                }
            )
        first = times[0] if len(path) > 1 else last_change
        deal["created_at"] = first - timedelta(days=self.rng.randint(3, 12))
        deal["updated_at"] = last_change if len(path) > 1 else deal["created_at"]
        deal["_first"] = deal["created_at"]
        self.deals.append(deal)
        return deal

    def add_activity(
        self,
        kind: str,
        description: str,
        occurred: datetime,
        *,
        contact: dict | None = None,
        deal: dict | None = None,
        follow_up: date | None = None,
        done: bool = False,
    ) -> dict:
        activity = {
            "id": len(self.activities) + 1,
            "contact_id": contact["id"] if contact else None,
            "deal_id": deal["id"] if deal else None,
            "type": kind,
            "description": description,
            "occurred_at": occurred,
            "follow_up_date": follow_up,
            "follow_up_done": bool(follow_up and done),
            "created_at": occurred,
            "updated_at": occurred,
        }
        self.activities.append(activity)
        return activity

    def set_positions(self) -> None:
        for stage in rules.STAGES:
            for position, deal in enumerate(d for d in self.deals if d["stage"] == stage):
                deal["position"] = position

    def write(self, conn: Connection) -> dict:
        self.set_positions()
        deal_rows = [{k: v for k, v in d.items() if not k.startswith("_")} for d in self.deals]
        for table, rows in (
            (organizations, self.orgs),
            (contacts, self.contacts),
            (deals, deal_rows),
            (stage_changes, self.changes),
            (activities, self.activities),
        ):
            if rows:
                conn.execute(insert(table), rows)
        return {
            "organizations": len(self.orgs),
            "contacts": len(self.contacts),
            "deals": len(self.deals),
            "activities": len(self.activities),
        }


def _add_organizations(b: Builder) -> dict[str, dict]:
    """Returns them by name."""
    rng = b.rng
    orgs: dict[str, dict] = {}
    for name, industry, web, notes in ORGANIZATIONS:
        orgs[name] = b.add_org(name, industry, web, notes, b.days(-rng.randint(380, 700)))
    return orgs


def _add_contacts(b: Builder, orgs: dict[str, dict]) -> dict[str, list[dict]]:
    """Two at each organization, three at ten of them, 60 in all. Returns them by their organization's name."""
    rng = b.rng
    names = [f"{first} {last}" for first, last in zip(FIRST_NAMES * 2, LAST_NAMES + LAST_NAMES[::-1])]
    rng.shuffle(names)
    third = set(rng.sample(sorted(orgs), 10))
    people: dict[str, list[dict]] = {}
    n = 0
    for org_name, org in orgs.items():
        people[org_name] = []
        for _ in range(3 if org_name in third else 2):
            title = JOB_TITLES[n % len(JOB_TITLES)]
            contact = b.add_contact(names[n], org, title, "lead", n, b.days(-rng.randint(200, 370)))
            people[org_name].append(contact)
            n += 1
    return people


def _main_contact(people: dict[str, list[dict]], org_name: str, index: int) -> dict | None:
    if index % 11 == 5:  # a few deals have no main contact
        return None
    group = people[org_name]
    return group[index % len(group)]


def _add_open_deals(b: Builder, orgs: dict[str, dict], people: dict[str, list[dict]]) -> None:
    rng = b.rng
    for i, (stage, name, org_name, value, days, probability) in enumerate(OPEN_DEALS):
        path = rules.OPEN_STAGES[: rules.OPEN_STAGES.index(stage) + 1]
        if name in RECENT_STAGE_CHANGES:
            ago, at = RECENT_STAGE_CHANGES[name]
        else:
            ago, at = rng.randint(7, 40), b.work_time()
        contact = _main_contact(people, org_name, i)
        b.add_deal(
            name, orgs[org_name], contact, stage, value, b.days(days), None, probability, path, b.at(b.days(-ago), at)
        )
        if contact and contact["status"] == "lead":
            contact["status"] = STATUS_FOR_OPEN[stage]


def _add_won_deals(b: Builder, orgs: dict[str, dict], people: dict[str, list[dict]]) -> None:
    """The main contact of each became a customer."""
    for i, (months_ago, day, name, org_name, value) in enumerate(WON_DEALS):
        closed = b.month_day(months_ago, day)
        contact = _main_contact(people, org_name, i + 1)
        at = b.work_time()  # drawn for every deal, so the random numbers after it stay the same
        b.add_deal(
            name,
            orgs[org_name],
            contact,
            "won",
            value,
            closed,
            closed,
            None,
            rules.FUNNEL_STAGES,
            b.at(closed, RECENT_WIN_TIMES.get(name, at)),
        )
        if contact:
            contact["status"] = "customer"


def _add_lost_deals(b: Builder, orgs: dict[str, dict], people: dict[str, list[dict]]) -> None:
    """Each was lost after the last open stage it reached."""
    for i, (reached, months_ago, day, name, org_name, value) in enumerate(LOST_DEALS):
        closed = b.month_day(months_ago, day)
        path = rules.OPEN_STAGES[: rules.OPEN_STAGES.index(reached) + 1] + ["lost"]
        b.add_deal(
            name,
            orgs[org_name],
            _main_contact(people, org_name, i + 2),
            "lost",
            value,
            closed,
            closed,
            None,
            path,
            b.at(closed, b.work_time()),
        )


def _qualify_some_leads(b: Builder) -> None:
    """Some contacts without deals are qualified."""
    for contact in b.contacts:
        if contact["status"] == "lead" and b.rng.random() < 0.3:
            contact["status"] = "qualified"


def _add_follow_ups(b: Builder) -> None:
    """Follow-ups not done: 4 overdue, 2 today, 8 in the next two weeks."""
    by_name = {d["name"]: d for d in b.deals}
    for kind, text, deal_name, days in FOLLOW_UPS:
        due = b.days(days)
        # Logged over a week ago, so the latest entries in recent activity are the ones the mockup shows
        logged = min(due, b.today) - timedelta(days=b.rng.randint(8, 14))
        b.add_activity(kind, text, b.at(logged, b.work_time()), deal=by_name[deal_name], follow_up=due)


def _add_latest_activities(b: Builder) -> None:
    by_name = {d["name"]: d for d in b.deals}
    for kind, text, deal_name, ago, at in RECENT_ACTIVITIES:
        b.add_activity(kind, text, b.at(b.days(-ago), at), deal=by_name[deal_name])


def _add_done_follow_ups(b: Builder) -> None:
    rng = b.rng
    done_deals = [d for d in b.deals if d["stage"] != "lost"]
    for i in range(12):
        deal = done_deals[(i * 5) % len(done_deals)]
        kind = ["call", "email", "note"][i % 3]
        end = deal["actual_close_date"] or b.today
        logged = end - timedelta(days=rng.randint(8, 30))
        b.add_activity(
            kind,
            rng.choice(TEXTS[kind]),
            b.at(logged, b.work_time()),
            deal=deal,
            follow_up=logged + timedelta(days=rng.randint(2, 7)),
            done=True,
        )


def _add_past_activities(b: Builder) -> None:
    """The rest: notes, calls and emails on deals and contacts over the past year, 150 activities in all."""
    rng = b.rng
    remaining = 150 - len(b.activities)
    for i in range(remaining):
        kind = ["call", "email", "note"][rng.randrange(3)]
        text = rng.choice(TEXTS[kind])
        if i % 3 == 0:
            contact = b.contacts[rng.randrange(len(b.contacts))]
            ago = rng.randint(6, 190)
            b.add_activity(kind, text, b.at(b.days(-ago), b.work_time()), contact=contact)
        else:
            deal = b.deals[rng.randrange(len(b.deals))]
            start = deal["_first"].astimezone().date()
            end = min(deal["actual_close_date"] or b.today, b.days(-6))
            if end <= start:
                end = start + timedelta(days=1)
            day = start + timedelta(days=rng.randint(0, (end - start).days))
            b.add_activity(kind, text, b.at(min(day, b.days(-6)), b.work_time()), deal=deal)


def build_standard(b: Builder) -> None:
    """The sample data people see. Every step draws from the same random numbers, so changing the order
    of the steps, or of the draws inside one, changes the data."""
    orgs = _add_organizations(b)
    people = _add_contacts(b, orgs)
    _add_open_deals(b, orgs, people)
    _add_won_deals(b, orgs, people)
    _add_lost_deals(b, orgs, people)
    _qualify_some_leads(b)
    _add_follow_ups(b)
    _add_latest_activities(b)
    _add_done_follow_ups(b)
    _add_past_activities(b)


def build_large(b: Builder, size: int) -> None:
    """About `size` of each record, for the speed run. Names are made from word lists."""
    rng = b.rng
    words = [
        "Harbor",
        "Fern",
        "Red",
        "Lark",
        "Oak",
        "Granary",
        "Lowell",
        "Stone",
        "North",
        "Salt",
        "Cedar",
        "Blue",
        "Meadow",
        "Kestrel",
        "Quarry",
        "Juniper",
        "Copper",
        "Maple",
        "Tide",
        "Pine",
        "Iron",
        "Silver",
        "Wind",
        "Bright",
        "Ash",
    ]
    kinds = [
        "Freight",
        "Clinics",
        "Packaging",
        "Hotels",
        "Schools",
        "Market",
        "Bakery",
        "Logistics",
        "Veterinary",
        "Brewing",
        "Credit Union",
        "Architects",
        "Farms",
        "Robotics",
        "Builders",
        "Legal",
        "Foods",
        "Care",
        "Marine",
        "Dental",
    ]
    industries = sorted({i for _, i, _, _ in ORGANIZATIONS})
    orgs = []
    for i in range(size):
        name = f"{words[i % len(words)]} {kinds[(i // len(words)) % len(kinds)]} {i // (len(words) * len(kinds)) + 1}"
        orgs.append(b.add_org(name, industries[i % len(industries)], f"org{i}", None, b.days(-rng.randint(380, 700))))
    for i in range(size):
        name = f"{FIRST_NAMES[i % len(FIRST_NAMES)]} {LAST_NAMES[(i // len(FIRST_NAMES)) % len(LAST_NAMES)]}"
        b.add_contact(
            name,
            orgs[i % size],
            JOB_TITLES[i % len(JOB_TITLES)],
            ["lead", "qualified", "customer"][i % 3],
            i,
            b.days(-rng.randint(200, 370)),
        )
    for i in range(size):
        stage = rng.choices(rules.STAGES, weights=[8, 8, 8, 8, 40, 28])[0]
        org = orgs[rng.randrange(size)]
        contact = b.contacts[rng.randrange(len(b.contacts))]
        value = rng.randrange(5_000, 120_000, 500)
        if rules.is_open(stage):
            path = rules.OPEN_STAGES[: rules.OPEN_STAGES.index(stage) + 1]
            expected, actual = b.days(rng.randint(-10, 90)), None
            last = b.at(b.days(-rng.randint(1, 40)), b.work_time())
        else:
            closed = b.month_day(rng.randint(0, 11), rng.randint(1, 28))
            expected = actual = closed
            path = rules.FUNNEL_STAGES if stage == "won" else rules.OPEN_STAGES[: rng.randint(1, 4)] + ["lost"]
            last = b.at(closed, b.work_time())
        b.add_deal(
            f"Deal {i + 1}: {rng.choice(['Network', 'Sensors', 'Portal', 'Upgrade', 'Support', 'Rollout'])}",
            org,
            contact,
            stage,
            value,
            expected,
            actual,
            None,
            path,
            last,
        )
    for i in range(size):
        kind = ["call", "email", "note"][i % 3]
        due = b.days(rng.randint(-10, 20)) if i % 10 == 0 else None
        occurred = b.at(b.days(-rng.randint(1, 300)), b.work_time())
        if i % 2:
            b.add_activity(
                kind, rng.choice(TEXTS[kind]), occurred, deal=b.deals[rng.randrange(len(b.deals))], follow_up=due
            )
        else:
            b.add_activity(
                kind,
                rng.choice(TEXTS[kind]),
                occurred,
                contact=b.contacts[rng.randrange(len(b.contacts))],
                follow_up=due,
            )


def _clear(conn: Connection) -> None:
    for table in (activities, stage_changes, deals, contacts, organizations):
        conn.execute(delete(table))


def _mark_added(conn: Connection) -> None:
    now = datetime.now(UTC)
    if conn.execute(select(app_state.c.id)).first() is None:
        conn.execute(insert(app_state).values(id=1, sample_data_added=True, created_at=now, updated_at=now))
    else:
        conn.execute(update(app_state).values(sample_data_added=True))


def seed(engine: Engine, size: int | None = None) -> dict:
    """Replace everything with the sample data, in one transaction."""
    builder = Builder(config.today(), config.now())
    if size:
        build_large(builder, size)
    else:
        build_standard(builder)
    with engine.begin() as conn:
        _clear(conn)
        counts = builder.write(conn)
        _mark_added(conn)
    return counts


def empty(engine: Engine) -> None:
    """Delete every record. The app_state row stays, so the sample data doesn't come back after a restart (R3)."""
    with engine.begin() as conn:
        _clear(conn)
        _mark_added(conn)


def add_on_first_start(engine: Engine) -> None:
    with engine.connect() as conn:
        row = conn.execute(select(app_state.c.sample_data_added)).first()
    if row is None or not row.sample_data_added:
        seed(engine)

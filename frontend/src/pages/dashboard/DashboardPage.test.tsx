import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import type { Activity, Dashboard, MonthFigure, RecentEntry } from "@/api/types";
import { never, offline, open, refusal, serve, TODAY } from "@/test/dealsDashboard";
import { DashboardPage } from "./DashboardPage";

const CHART_WIDTH = 1200;

beforeEach(() => {
  // jsdom gives everything no size, and Recharts draws nothing in a box with no size
  vi.spyOn(Element.prototype, "clientWidth", "get").mockReturnValue(CHART_WIDTH);
  vi.spyOn(Element.prototype, "clientHeight", "get").mockReturnValue(260);
});
afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

const LABELS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
/** The year's months, with nothing won except where it's given by label */
function months(won: Record<string, [revenueCents: number, count: number]> = {}): MonthFigure[] {
  return LABELS.map((label, i) => ({
    month: `2026-${String(i + 1).padStart(2, "0")}`,
    label,
    revenue_cents: won[label]?.[0] ?? 0,
    count: won[label]?.[1] ?? 0,
  }));
}

const followUp: Activity = {
  kind: "activity",
  id: 31,
  type: "call",
  description: "Call about the renewal",
  occurred_at: "2026-12-18T10:00:00Z",
  follow_up_date: "2026-12-20",
  follow_up_done: false,
  follow_up_status: "overdue",
  days_away: -2,
  contact: null,
  deal: { id: 7, name: "Fleet tracking rollout" },
  organization_name: "Harbor Lane Freight",
  created_at: "",
  updated_at: "",
};

function entry(extra: Partial<RecentEntry>): RecentEntry {
  return {
    kind: "activity",
    id: 1,
    type: "note",
    text: "A note",
    at: "2026-12-18T12:00:00",
    contact: null,
    deal: null,
    ...extra,
  };
}

const full: Dashboard = {
  today: TODAY,
  open_pipeline_cents: 10_000_000,
  open_count: 3,
  late_count: 1,
  expected_revenue_cents: 5_500_000,
  won_this_month_cents: 2_500_000,
  won_this_month_count: 1,
  won_last_month_cents: 9_000_000,
  last_month_label: "November",
  won_last_12_months_cents: 11_500_000,
  follow_ups_overdue: 1,
  follow_ups_due_today: 4,
  months: months({ Nov: [9_000_000, 2], Dec: [2_500_000, 1] }),
  stages: [
    { stage: "new", name: "New", count: 1, value_cents: 4_000_000, expected_cents: 400_000 },
    { stage: "qualified", name: "Qualified", count: 0, value_cents: 0, expected_cents: 0 },
    { stage: "proposal", name: "Proposal", count: 1, value_cents: 1_200_000, expected_cents: 600_000 },
    { stage: "negotiation", name: "Negotiation", count: 1, value_cents: 4_800_000, expected_cents: 4_500_000 },
  ],
  funnel: [
    { stage: "new", name: "New", count: 6, value_cents: 21_500_000 },
    { stage: "won", name: "Won", count: 3, value_cents: 11_500_000 },
  ],
  recent: [
    entry({
      id: 1,
      text: "Sent the quote",
      at: "2026-12-22T09:40:00",
      deal: { id: 7, name: "Fleet tracking rollout" },
    }),
    entry({
      id: 2,
      type: "call",
      text: "Rang Dana",
      at: "2026-12-21T16:15:00",
      contact: { id: 11, name: "Dana Whitfield" },
    }),
    entry({ id: 3, kind: "stage_change", type: "stage", text: "Moved to Won", deal: { id: 9, name: "Annual audit" } }),
  ],
  follow_ups: [followUp],
  record_count: 12,
};
const empty: Dashboard = {
  ...full,
  open_pipeline_cents: 0,
  open_count: 0,
  late_count: 0,
  expected_revenue_cents: 0,
  won_this_month_cents: 0,
  won_this_month_count: 0,
  won_last_month_cents: 0,
  won_last_12_months_cents: 0,
  follow_ups_overdue: 0,
  follow_ups_due_today: 0,
  months: months(),
  stages: full.stages.map((s) => ({ ...s, count: 0, value_cents: 0, expected_cents: 0 })),
  funnel: full.funnel.map((s) => ({ ...s, count: 0, value_cents: 0 })),
  recent: [],
  follow_ups: [],
  record_count: 0,
};

function start(dashboard: unknown, routes: Record<string, unknown> = {}) {
  const sent = serve({ "GET /dashboard": dashboard, ...routes });
  return { sent, user: open(<DashboardPage />) };
}
const panel = async (name: string) => within(await screen.findByRole("region", { name }));
/** A figure in the band, with the line under it */
const figure = (label: string) => screen.getByText(label, { selector: "dt" }).parentElement;
const chart = (name: RegExp) => screen.findByRole("img", { name });
/** Points at the middle of a chart's month, counting from 0 */
function hoverMonth(element: HTMLElement, index: number, left: number, right: number) {
  const drawing = element.querySelector("svg");
  if (!drawing) throw new Error("The chart isn't drawn");
  const width = (CHART_WIDTH - left - right) / 12;
  fireEvent.mouseMove(drawing, { clientX: left + width * (index + 0.5), clientY: 100 });
}

describe("the band", () => {
  test("opens with the year's sales and shows the four figures", async () => {
    start(full);
    expect(await screen.findByRole("heading", { level: 1 })).toHaveTextContent("$115,000 won in the last 12 months.");
    expect(figure("Open pipeline")).toHaveTextContent("$100,0003 deals, 1 late");
    expect(figure("Expected revenue")).toHaveTextContent("$55,000");
    expect(figure("Won this month")).toHaveTextContent("$25,0001 deal. November was $90,000");
    expect(figure("Follow-ups overdue")).toHaveTextContent("14 more due today");
    expect(document.title).toBe("Dashboard · Accountable");
  });

  test("the revenue chart marks the best month and this month, on a rounded axis", async () => {
    start(full);
    const revenue = within(await chart(/^Revenue won in each of the last 12 months.*Nov: \$90,000, Dec: \$25,000$/));
    expect(await revenue.findByText("$90,000")).toBeInTheDocument();
    expect(revenue.getByText("$25,000")).toBeInTheDocument();
    for (const tick of ["$0", "$50K", "$100K"]) expect(revenue.getByText(tick)).toBeInTheDocument();
    expect(revenue.queryByText("$150K")).not.toBeInTheDocument();
  });

  test("when this month is the best, it's marked once", async () => {
    start({ ...full, months: months({ Dec: [30_000_000, 3] }) });
    const revenue = within(await chart(/^Revenue won/));
    expect(await revenue.findAllByText("$300,000")).toHaveLength(1);
  });

  test("the deals won chart shows each month's count", async () => {
    start(full);
    const won = within(await chart(/^Deals won in each of the last 12 months\. Jan: 0,.*Nov: 2, Dec: 1$/));
    expect(await won.findByText("Nov")).toBeInTheDocument();
    expect(won.getByText("2")).toBeInTheDocument();
    expect(won.getByText("1")).toBeInTheDocument();
  });

  test("pointing at a month shows its exact figures", async () => {
    start(full);
    const won = await chart(/^Deals won/);
    await within(won).findByText("Nov");
    hoverMonth(won, 10, 48, 84);
    expect(await within(won).findByText("2 deals won")).toBeInTheDocument();
    expect(within(won).getByText(/Nov 2026/)).toBeInTheDocument();

    const revenue = await chart(/^Revenue won/);
    hoverMonth(revenue, 11, 48, 84);
    expect(await within(revenue).findByText(/Dec 2026/)).toHaveTextContent("Dec 2026$25,000");
  });
});

describe("the panels", () => {
  test("the open pipeline shows each stage's deals, value and expected revenue, and the total", async () => {
    start(full);
    const pipeline = await panel("Open pipeline");
    const rows = pipeline.getAllByRole("row").map((row) =>
      within(row)
        .getAllByRole(row.closest("thead") ? "columnheader" : "cell")
        .map((cell) => cell.textContent),
    );
    expect(rows).toEqual([
      ["Stage", "Deals", "Total value", "Expected"],
      ["New", "1", "$40,000", "$4,000"],
      ["Qualified", "0", "$0", "$0"],
      ["Proposal", "1", "$12,000", "$6,000"],
      ["Negotiation", "1", "$48,000", "$45,000"],
      ["All open", "3", "$100,000", "$55,000"],
    ]);
  });

  test("the funnel shows what reached each stage, and pointing at one shows its figures", async () => {
    start(full);
    const funnel = await panel("Sales funnel");
    const drawing = funnel.getByRole("img", { name: "Sales funnel: New $215,000, Won $115,000" });
    expect(funnel.getByText("6 deals")).toBeInTheDocument();
    const [, won] = drawing.querySelectorAll("path");
    fireEvent.pointerMove(won, { clientX: 100, clientY: 100 });
    expect(screen.getByRole("tooltip")).toHaveTextContent("Won$115,000 · 3 deals");
    fireEvent.pointerLeave(won);
    expect(screen.queryByRole("tooltip")).not.toBeInTheDocument();
  });

  test("recent activity says what happened and when, and links to its deal or contact", async () => {
    start(full);
    const recent = await panel("Recent activity");
    const links = recent.getAllByRole("link");
    expect(links.map((link) => link.getAttribute("href"))).toEqual(["/deals/7", "/contacts/11", "/deals/9"]);
    expect(links[0]).toHaveTextContent(/Sent the quoteFleet tracking rollout, today, 9:40\sAM/);
    expect(links[1]).toHaveTextContent(/Rang DanaDana Whitfield, yesterday, 4:15\sPM/);
    expect(links[2]).toHaveTextContent("Moved to WonAnnual audit, Dec 18, 2026");
  });

  test("marking a follow-up done saves it and takes it off the list", async () => {
    let followUps = [followUp];
    const { user, sent } = start(() => ({ ...full, follow_ups: followUps }), {
      "PATCH /activities/31": () => {
        followUps = [];
        return {};
      },
    });
    await user.click(await screen.findByRole("button", { name: "Mark done: Call about the renewal" }));
    await waitFor(() => expect(screen.queryByText("Call about the renewal")).not.toBeInTheDocument());
    expect(sent).toEqual([{ method: "PATCH", path: "/activities/31", body: { follow_up_done: true } }]);
    expect(screen.getByRole("status")).toHaveTextContent("Follow-up marked done");
    expect((await panel("Follow-ups")).getByText(/^Nothing to follow up\./)).toBeInTheDocument();
  });

  test("when that can't be saved, it stays and a message says why", async () => {
    const { user } = start(full, { "PATCH /activities/31": refusal(404, "That activity wasn't found.") });
    await user.click(await screen.findByRole("button", { name: "Mark done: Call about the renewal" }));
    await waitFor(() => expect(screen.getByRole("status")).toHaveTextContent("That activity wasn't found."));
    expect(screen.getByText("Call about the renewal")).toBeInTheDocument();
  });

  test("a follow-up links to its deal, or to its contact when it has no deal", async () => {
    const other = { ...followUp, id: 32, description: "Send prices", deal: null, organization_name: null };
    start({ ...full, follow_ups: [followUp, { ...other, contact: { id: 11, name: "Dana Whitfield" } }] });
    const list = await panel("Follow-ups");
    expect(list.getByRole("link", { name: "Call about the renewal" })).toHaveAttribute("href", "/deals/7");
    expect(list.getByRole("link", { name: "Send prices" })).toHaveAttribute("href", "/contacts/11");
    expect(list.getByText("Dana Whitfield")).toBeInTheDocument();
  });
});

describe("with nothing to show", () => {
  test("it keeps its layout with zeros and points to the first step", async () => {
    start(empty);
    expect(await screen.findByText("Start with your first organization.")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Add your first organization" })).toHaveAttribute(
      "href",
      "/organizations?add=1",
    );
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("$0 won in the last 12 months.");
    expect(figure("Follow-ups overdue")).toHaveTextContent("00 more due today");
    expect((await panel("Recent activity")).getByText(/^Nothing yet\./)).toBeInTheDocument();
    expect((await panel("Sales funnel")).getAllByText("0 deals")).toHaveLength(2);
    // The axis still has a scale, and no month is marked as the best
    const revenue = within(await chart(/^Revenue won/));
    expect(await revenue.findByText("$50K")).toBeInTheDocument();
    expect(revenue.getAllByText("$0")).toHaveLength(1);
  });

  test("with records, there's no first step", async () => {
    start({ ...empty, record_count: 1 });
    expect(await screen.findByRole("heading", { level: 1 })).toHaveTextContent("$0 won");
    expect(screen.queryByText("Start with your first organization.")).not.toBeInTheDocument();
  });

  test("while loading it says so", () => {
    start(never);
    expect(screen.getAllByLabelText("Loading")).toHaveLength(2);
    expect(screen.queryByRole("heading", { level: 1 })).not.toBeInTheDocument();
  });

  test("when the server can't be reached it says so, and Try again loads the dashboard", async () => {
    let online = false;
    const { user } = start(() => (online ? full : offline()));
    expect(await screen.findByRole("alert")).toHaveTextContent("Accountable's server can't be reached.");
    online = true;
    await user.click(screen.getByRole("button", { name: "Try again" }));
    expect(await screen.findByRole("heading", { level: 1 })).toHaveTextContent("$115,000 won");
  });
});

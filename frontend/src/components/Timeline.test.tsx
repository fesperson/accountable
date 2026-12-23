import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router";
import { expect, test, vi } from "vitest";
import type { Activity, StageChange, TimelineEntry } from "@/api/types";
import { TimelineList } from "./Timeline";

const deal = { id: 7, name: "Fleet tracking rollout" };

function activity(id: number, description: string, extra: Partial<Activity> = {}): Activity {
  return {
    kind: "activity",
    id,
    type: "call",
    description,
    occurred_at: "2026-12-21T10:00:00Z",
    follow_up_date: null,
    follow_up_done: false,
    follow_up_status: null,
    days_away: null,
    contact: null,
    deal,
    organization_name: "Harbor Lane Freight",
    created_at: "",
    updated_at: "",
    ...extra,
  };
}

const change: StageChange = {
  kind: "stage_change",
  id: 1,
  from_stage: "new",
  to_stage: "qualified",
  text: "Moved from New to Qualified",
  changed_at: "2026-12-22T09:00:00Z",
  deal,
};

const entries: TimelineEntry[] = [
  change,
  activity(2, "Agree the start date", { follow_up_date: "2026-12-24", follow_up_status: "upcoming", days_away: 2 }),
  activity(3, "Sent the checklist", { follow_up_date: "2026-12-18", follow_up_done: true }),
  activity(4, "Introductory call"),
];

function setup(showDeal = false) {
  const handlers = { onEdit: vi.fn(), onDelete: vi.fn(), onToggleDone: vi.fn() };
  render(<TimelineList entries={entries} today="2026-12-22" showDeal={showDeal} {...handlers} />, {
    wrapper: MemoryRouter,
  });
  const items = within(screen.getByRole("list", { name: "Timeline" })).getAllByRole("listitem");
  return { handlers, items };
}

test("activities have edit and delete buttons, and stage change entries have none", async () => {
  const { handlers, items } = setup();
  expect(items).toHaveLength(4);
  expect(items[0]).toHaveTextContent("Moved from New to Qualified");
  expect(within(items[0]).queryAllByRole("button")).toHaveLength(0);
  for (const item of items.slice(1)) {
    expect(within(item).getByRole("button", { name: /^Edit activity/ })).toBeInTheDocument();
    expect(within(item).getByRole("button", { name: /^Delete activity/ })).toBeInTheDocument();
  }
  const user = userEvent.setup();
  await user.click(screen.getByRole("button", { name: "Edit activity: Introductory call" }));
  expect(handlers.onEdit).toHaveBeenCalledWith(expect.objectContaining({ id: 4 }));
  await user.click(screen.getByRole("button", { name: "Delete activity: Introductory call" }));
  expect(handlers.onDelete).toHaveBeenCalledWith(expect.objectContaining({ id: 4 }));
});

test("a follow-up has Done, a done one has Not done, and an activity without one has neither", async () => {
  const { handlers, items } = setup();
  expect(items[1]).toHaveTextContent("Follow up Dec 24, 2026 · In 2 days");
  expect(items[2]).toHaveTextContent("Follow-up done · Dec 18, 2026");
  expect(within(items[3]).queryByRole("button", { name: /done/i })).not.toBeInTheDocument();
  const user = userEvent.setup();
  await user.click(screen.getByRole("button", { name: "Mark done: Agree the start date" }));
  expect(handlers.onToggleDone).toHaveBeenCalledWith(expect.objectContaining({ id: 2, follow_up_done: false }));
  await user.click(screen.getByRole("button", { name: "Mark not done: Sent the checklist" }));
  expect(handlers.onToggleDone).toHaveBeenCalledWith(expect.objectContaining({ id: 3, follow_up_done: true }));
});

test("on a contact's page each entry links to its deal", () => {
  setup(true);
  expect(screen.getAllByRole("link", { name: "Fleet tracking rollout" })).toHaveLength(4);
});

test("a description with markup shows as text", () => {
  const handlers = { onEdit: vi.fn(), onDelete: vi.fn(), onToggleDone: vi.fn() };
  render(<TimelineList entries={[activity(9, "<img src=x onerror=alert(1)>")]} today="2026-12-22" {...handlers} />, {
    wrapper: MemoryRouter,
  });
  expect(screen.getByText("<img src=x onerror=alert(1)>")).toBeInTheDocument();
  expect(document.querySelector("img")).toBeNull();
});

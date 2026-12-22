import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router";
import { expect, test, vi } from "vitest";
import type { Activity } from "@/api/types";
import { FollowUps } from "./FollowUps";

function followUp(id: number, days: number): Activity {
  return {
    kind: "activity",
    id,
    type: "call",
    description: `Follow-up ${id}`,
    occurred_at: "2026-12-20T10:00:00Z",
    follow_up_date: "2026-12-22",
    follow_up_done: false,
    follow_up_status: days < 0 ? "overdue" : days === 0 ? "today" : "upcoming",
    days_away: days,
    contact: null,
    deal: { id: 100 + id, name: `Deal ${id}` },
    organization_name: "Harbor Lane Freight",
    created_at: "",
    updated_at: "",
  };
}

const fourteen = [-6, -4, -3, -1, 0, 0, 1, 2, 3, 8, 9, 10, 11, 13].map((d, i) => followUp(i + 1, d));

test("the first 8 show, then the rest on Show more", async () => {
  render(<FollowUps followUps={fourteen} onDone={vi.fn()} />, { wrapper: MemoryRouter });
  expect(screen.getAllByTestId("follow-up")).toHaveLength(8);
  expect(screen.getByText("6 days overdue")).toBeInTheDocument();
  expect(screen.getAllByText("Today")).toHaveLength(2);
  await userEvent.setup().click(screen.getByRole("button", { name: "Show 6 more" }));
  expect(screen.getAllByTestId("follow-up")).toHaveLength(14);
  expect(screen.queryByRole("button", { name: /Show \d+ more/ })).not.toBeInTheDocument();
});

test("each can be marked done", async () => {
  const onDone = vi.fn();
  render(<FollowUps followUps={fourteen.slice(0, 3)} onDone={onDone} />, { wrapper: MemoryRouter });
  await userEvent.setup().click(screen.getByRole("button", { name: "Mark done: Follow-up 2" }));
  expect(onDone).toHaveBeenCalledWith(expect.objectContaining({ id: 2 }));
  expect(screen.queryByRole("button", { name: /Show \d+ more/ })).not.toBeInTheDocument();
});

test("overdue ones are in dark Raspberry", () => {
  render(<FollowUps followUps={fourteen.slice(0, 5)} onDone={vi.fn()} />, { wrapper: MemoryRouter });
  expect(screen.getByText("6 days overdue")).toHaveClass("text-raspberry-dark");
  expect(screen.getByText("Today")).not.toHaveClass("text-raspberry-dark");
});

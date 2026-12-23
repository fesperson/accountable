import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { expect, test, vi } from "vitest";
import { fireEvent } from "@testing-library/react";
import { CloseDateDialog } from "./CloseDateDialog";

function setup() {
  const onConfirm = vi.fn();
  const onCancel = vi.fn();
  render(
    <CloseDateDialog
      open
      stage="won"
      dealName="Fleet tracking rollout"
      today="2026-12-22"
      onConfirm={onConfirm}
      onCancel={onCancel}
    />,
  );
  return { onConfirm, onCancel, user: userEvent.setup() };
}

test("starts at today from the API and can't go past it", () => {
  setup();
  const input = screen.getByLabelText(/Actual close date/);
  expect(input).toHaveValue("2026-12-22");
  expect(input).toHaveAttribute("max", "2026-12-22");
  expect(screen.getByRole("heading", { name: "When was it won?" })).toBeInTheDocument();
});

test("opens with the date focused, not the Close button before it", () => {
  setup();
  expect(screen.getByLabelText(/Actual close date/)).toHaveFocus();
});

test("refuses a future date", async () => {
  const { onConfirm, user } = setup();
  fireEvent.change(screen.getByLabelText(/Actual close date/), { target: { value: "2026-12-23" } });
  await user.click(screen.getByRole("button", { name: "Move to Won" }));
  expect(screen.getByText("The actual close date can't be in the future.")).toBeInTheDocument();
  expect(onConfirm).not.toHaveBeenCalled();
});

test("confirms an earlier date", async () => {
  const { onConfirm, user } = setup();
  fireEvent.change(screen.getByLabelText(/Actual close date/), { target: { value: "2026-12-18" } });
  await user.click(screen.getByRole("button", { name: "Move to Won" }));
  expect(onConfirm).toHaveBeenCalledWith("2026-12-18");
});

test("cancel reports back", async () => {
  const { onCancel, onConfirm, user } = setup();
  await user.click(screen.getByRole("button", { name: "Cancel" }));
  expect(onCancel).toHaveBeenCalled();
  expect(onConfirm).not.toHaveBeenCalled();
});

test("Escape cancels too", async () => {
  const { onCancel, user } = setup();
  await user.keyboard("{Escape}");
  expect(onCancel).toHaveBeenCalled();
});

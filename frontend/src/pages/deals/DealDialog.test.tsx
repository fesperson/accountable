import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router";
import { expect, test } from "vitest";
import { keys } from "@/api/queries";
import type { Contact, Deal, Organization, Stages } from "@/api/types";
import { ToastProvider } from "@/components/Toast";
import { DealDialog } from "./DealDialog";

const stages: Stages = {
  today: "2026-12-22",
  stages: [
    { id: "new", name: "New", probability: 10, open: true },
    { id: "qualified", name: "Qualified", probability: 25, open: true },
    { id: "proposal", name: "Proposal", probability: 50, open: true },
    { id: "negotiation", name: "Negotiation", probability: 75, open: true },
    { id: "won", name: "Won", probability: 100, open: false },
    { id: "lost", name: "Lost", probability: 0, open: false },
  ],
};

const deal = {
  id: 7,
  name: "Fleet tracking rollout",
  organization_id: 1,
  organization_name: "Harbor Lane Freight",
  main_contact_id: null,
  main_contact_name: null,
  stage: "proposal",
  position: 0,
  value_cents: 6_400_000,
  probability: 60,
  expected_close_date: "2027-02-26",
  actual_close_date: null,
  close_date: "2027-02-26",
  is_late: false,
} as Deal;

function renderDialog(props: Partial<Parameters<typeof DealDialog>[0]> = {}) {
  const client = new QueryClient({ defaultOptions: { queries: { staleTime: Infinity, retry: false } } });
  client.setQueryData(keys.stages, stages);
  client.setQueryData<Organization[]>(keys.organizations, [
    { id: 1, name: "Harbor Lane Freight", industry: "Logistics" } as Organization,
  ]);
  client.setQueryData<Contact[]>(keys.contacts, []);
  render(
    <QueryClientProvider client={client}>
      <MemoryRouter>
        <ToastProvider>
          <DealDialog open onOpenChange={() => {}} {...props} />
        </ToastProvider>
      </MemoryRouter>
    </QueryClientProvider>,
  );
  return userEvent.setup();
}

const probability = () => screen.getByLabelText(/Probability/);
const stage = () => screen.getByLabelText(/^Stage/);

test("choosing a stage fills in its usual probability, which can still be changed", async () => {
  const user = renderDialog();
  expect(probability()).toHaveValue(10);
  await user.selectOptions(stage(), "negotiation");
  expect(probability()).toHaveValue(75);
  await user.clear(probability());
  await user.type(probability(), "85");
  expect(probability()).toHaveValue(85);
  expect(probability()).toBeEnabled();
});

test("Won and Lost show 100% and 0% and can't be changed", async () => {
  const user = renderDialog();
  await user.selectOptions(stage(), "won");
  expect(probability()).toHaveValue("100");
  expect(probability()).toBeDisabled();
  await user.selectOptions(stage(), "lost");
  expect(probability()).toHaveValue("0");
  expect(probability()).toBeDisabled();
});

test("choosing Won when adding shows an actual close date field in the form", async () => {
  const user = renderDialog();
  expect(screen.queryByLabelText(/Actual close date/)).not.toBeInTheDocument();
  expect(screen.getByLabelText(/Expected close date/)).toBeInTheDocument();
  await user.selectOptions(stage(), "won");
  expect(screen.getByLabelText(/Actual close date/)).toHaveValue("2026-12-22");
  expect(screen.queryByLabelText(/Expected close date/)).not.toBeInTheDocument();
  // no second dialog
  expect(screen.queryByRole("heading", { name: "When was it won?" })).not.toBeInTheDocument();
});

test("choosing Won when editing asks for the date, and cancelling keeps the old stage and other edits", async () => {
  const user = renderDialog({ deal });
  await user.clear(screen.getByLabelText(/^Name/));
  await user.type(screen.getByLabelText(/^Name/), "Fleet tracking, phase 1");
  await user.selectOptions(stage(), "won");
  expect(await screen.findByRole("heading", { name: "When was it won?" })).toBeInTheDocument();
  await user.click(screen.getByRole("button", { name: "Cancel" }));
  expect(await screen.findByLabelText(/^Stage/)).toHaveValue("proposal");
  expect(screen.getByLabelText(/^Name/)).toHaveValue("Fleet tracking, phase 1");
  expect(probability()).toHaveValue(60);
});

test("the organization starts empty when adding, and the stage starts at the column's", () => {
  renderDialog({ stage: "qualified" });
  expect(stage()).toHaveValue("qualified");
  expect(probability()).toHaveValue(25);
  expect(screen.getByRole("combobox", { name: /Organization/ })).toHaveTextContent("Choose an organization");
});

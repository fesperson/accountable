import { screen, waitFor, within } from "@testing-library/react";
import { afterEach, expect, test, vi } from "vitest";
import type { DealDetail } from "@/api/types";
import {
  makeContact,
  makeDealDetail,
  makeOrganization,
  never,
  offline,
  open,
  refusal,
  serve,
} from "@/test/dealsDashboard";
import { DealPage } from "./DealPage";

afterEach(() => vi.unstubAllGlobals());

function start(deal: DealDetail | (() => unknown), routes: Record<string, unknown> = {}) {
  const sent = serve({
    "GET /deals/7": deal,
    "GET /deals/7/timeline": [],
    "GET /organizations": [makeOrganization()],
    ...routes,
  });
  return { sent, user: open(<DealPage />, { path: "/deals/:id", at: "/deals/7" }) };
}
/** The panel under a heading in the right-hand column */
async function panel(heading: string) {
  const title = await screen.findByRole("heading", { name: heading });
  const section = title.closest("section");
  if (!section) throw new Error(`${heading} isn't in a panel`);
  return within(section);
}
/** The value beside a label */
const fact = (scope: ReturnType<typeof within>, label: string) => scope.getByText(label).nextElementSibling;

test("an open deal shows its figures, organization and main contact", async () => {
  start(makeDealDetail({ value_cents: 100_050, probability: 25, main_contact: makeContact() }));
  expect(await screen.findByRole("heading", { level: 1, name: "Fleet tracking rollout" })).toBeInTheDocument();
  const details = await panel("Details");
  expect(fact(details, "Stage")).toHaveTextContent("Proposal");
  expect(fact(details, "Value")).toHaveTextContent("$1,000.50");
  // 25% of $1,000.50 is $250.125, rounded half up to the cent
  expect(fact(details, "Expected revenue")).toHaveTextContent("$250.13");
  expect(fact(details, "Expected close")).toHaveTextContent(/^Feb 26, 2027$/);
  expect(details.queryByText("Actual close")).not.toBeInTheDocument();

  const organization = await panel("Organization");
  expect(organization.getByRole("link", { name: "Harbor Lane Freight" })).toHaveAttribute("href", "/organizations/1");
  expect(fact(organization, "Industry")).toHaveTextContent("Logistics");

  const contact = await panel("Main contact");
  expect(contact.getByRole("link", { name: "Dana Whitfield" })).toHaveAttribute("href", "/contacts/11");
  expect(contact.getByRole("link", { name: "dana@harborlane.example" })).toHaveAttribute(
    "href",
    "mailto:dana@harborlane.example",
  );
  expect(fact(contact, "Job title")).toHaveTextContent("Fleet manager");
  expect(fact(contact, "Status")).toHaveTextContent("Qualified");
});

test("a late deal says so beside its dates", async () => {
  start(makeDealDetail({ expected_close_date: "2026-12-01", close_date: "2026-12-01", is_late: true }));
  expect(fact(await panel("Details"), "Expected close")).toHaveTextContent("Dec 1, 2026 · late");
  expect(screen.getByText("Late")).toBeInTheDocument();
});

test("a won deal shows when it closed, and what's missing is spelled out", async () => {
  start(
    makeDealDetail({
      stage: "won",
      probability: 100,
      actual_close_date: "2026-12-10",
      close_date: "2026-12-10",
      organization: makeOrganization({ industry: null }),
      main_contact: makeContact({ email: null, job_title: null }),
    }),
  );
  expect(fact(await panel("Details"), "Actual close")).toHaveTextContent("Dec 10, 2026");
  expect(screen.getByText("Closed").nextElementSibling).toHaveTextContent("Dec 10, 2026");
  expect(fact(await panel("Organization"), "Industry")).toHaveTextContent("Not set");
  expect((await panel("Main contact")).getAllByText("Not set")).toHaveLength(2);
});

test("with no organization or contact, it says how to choose them", async () => {
  start(makeDealDetail({ organization: null, organization_id: null, organization_name: null }));
  expect(
    await screen.findByText("This deal's organization was deleted. Edit the deal to choose another."),
  ).toBeInTheDocument();
  expect(screen.getByText("No main contact. Edit the deal to choose one.")).toBeInTheDocument();
  expect(screen.getByText("None")).toBeInTheDocument();
});

test("a saved edit shows on the page", async () => {
  let name = "Fleet tracking rollout";
  const { user, sent } = start(() => makeDealDetail({ name }), {
    "PATCH /deals/7": () => {
      name = "Phase 1";
      return {};
    },
  });
  await user.click(await screen.findByRole("button", { name: "Edit deal" }));
  await user.clear(await screen.findByLabelText(/^Name/));
  await user.type(screen.getByLabelText(/^Name/), "Phase 1");
  await user.click(screen.getByRole("button", { name: "Save" }));
  expect(await screen.findByRole("heading", { level: 1, name: "Phase 1" })).toBeInTheDocument();
  expect(sent[0].body).toEqual({ name: "Phase 1" });
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
});

test("deleting asks first, then goes back to the deals", async () => {
  const { user, sent } = start(makeDealDetail({ activity_count: 1 }), { "DELETE /deals/7": null });
  await user.click(await screen.findByRole("button", { name: "Delete deal" }));
  const dialog = await screen.findByRole("alertdialog", { name: "Delete Fleet tracking rollout?" });
  expect(dialog).toHaveTextContent("Its 1 activity and its stage history will be deleted too.");
  expect(sent).toEqual([]);
  await user.click(within(dialog).getByRole("button", { name: "Delete deal" }));
  await waitFor(() => expect(screen.getByTestId("address")).toHaveTextContent(/^\/deals$/));
  expect(sent).toEqual([{ method: "DELETE", path: "/deals/7", body: undefined }]);
  expect(screen.getByRole("status")).toHaveTextContent("Deal deleted");
});

test("a deal that doesn't exist says so, with a way back", async () => {
  start(refusal(404, "That deal wasn't found."));
  expect(await screen.findByText("That deal wasn't found.")).toBeInTheDocument();
  expect(screen.getByRole("link", { name: "Go to deals" })).toHaveAttribute("href", "/deals");
});

test("while loading it says so", () => {
  start(never);
  expect(screen.getByLabelText("Loading")).toBeInTheDocument();
});

test("Try again loads the deal once the server is back", async () => {
  let online = false;
  const { user } = start(() => (online ? makeDealDetail() : offline()));
  expect(await screen.findByRole("alert")).toHaveTextContent("Accountable's server can't be reached.");
  online = true;
  await user.click(screen.getByRole("button", { name: "Try again" }));
  expect(await screen.findByRole("heading", { level: 1, name: "Fleet tracking rollout" })).toBeInTheDocument();
});

import { screen, waitFor, within } from "@testing-library/react";
import { afterEach, expect, test, vi } from "vitest";
import { makeDeal, makeOrganization, never, offline, open, refusal, serve } from "@/test/dealsDashboard";
import { DealsPage } from "./DealsPage";

afterEach(() => vi.unstubAllGlobals());

const late = makeDeal({
  main_contact_id: 11,
  main_contact_name: "Dana Whitfield",
  close_date: "2026-12-01",
  is_late: true,
  activity_count: 2,
});
const orphan = makeDeal({
  id: 8,
  name: "Annual audit",
  organization_id: null,
  organization_name: null,
  stage: "won",
  probability: 100,
  value_cents: 125_050,
  close_date: "2026-11-05",
});

function start(routes: Record<string, unknown> = {}) {
  const sent = serve({ "GET /deals": [late, orphan], "GET /organizations": [makeOrganization()], ...routes });
  return { sent, user: open(<DealsPage />, { path: "/deals" }) };
}
const row = async (name: RegExp) => screen.findByRole("row", { name });

test("each deal shows its links, stage, value, probability and close date", async () => {
  start();
  const first = within(await row(/Fleet tracking rollout/));
  expect(first.getByRole("link", { name: "Fleet tracking rollout" })).toHaveAttribute("href", "/deals/7");
  expect(first.getByRole("link", { name: "Harbor Lane Freight" })).toHaveAttribute("href", "/organizations/1");
  expect(first.getByRole("link", { name: "Dana Whitfield" })).toHaveAttribute("href", "/contacts/11");
  for (const text of ["Proposal", "$64,000", "60%", "Dec 1, 2026", "Late"])
    expect(first.getByText(text)).toBeInTheDocument();

  const second = within(await row(/Annual audit/));
  expect(second.getAllByText("None")).toHaveLength(2);
  expect(second.getByText("$1,250.50")).toBeInTheDocument();
  expect(second.queryByText("Late")).not.toBeInTheDocument();
  expect(document.title).toBe("Deals · Accountable");
});

test("search finds a deal by its main contact", async () => {
  const { user } = start();
  await row(/Annual audit/);
  await user.type(screen.getByRole("searchbox", { name: "Search deals" }), "whitf");
  expect(screen.getByRole("link", { name: "Fleet tracking rollout" })).toBeInTheDocument();
  expect(screen.queryByRole("link", { name: "Annual audit" })).not.toBeInTheDocument();
});

test.each([
  ["Organization", "Fleet tracking rollout"],
  ["Main contact", "Fleet tracking rollout"],
  ["Stage", "Fleet tracking rollout"],
  ["Value", "Annual audit"],
  ["Probability", "Fleet tracking rollout"],
  ["Close date", "Annual audit"],
])("sorting by %s puts %s first", async (heading, first) => {
  const { user } = start();
  await row(/Annual audit/);
  await user.click(screen.getByRole("button", { name: heading }));
  expect(screen.getByRole("columnheader", { name: heading })).toHaveAttribute("aria-sort", "ascending");
  const [, top] = screen.getAllByRole("row");
  expect(within(top).getByRole("link", { name: first })).toBeInTheDocument();
});

test("editing opens the deal's own form, and saving closes it", async () => {
  const { user, sent } = start({ "PATCH /deals/8": {} });
  await user.click(await screen.findByRole("button", { name: "Edit Annual audit" }));
  expect(await screen.findByRole("heading", { name: "Edit Annual audit" })).toBeInTheDocument();
  await user.type(screen.getByLabelText(/^Name/), " 2026");
  await user.click(screen.getByRole("button", { name: "Save" }));
  await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
  expect(sent[0]).toMatchObject({ method: "PATCH", path: "/deals/8", body: { name: "Annual audit 2026" } });
});

test("Add deal opens an empty form", async () => {
  const { user } = start();
  await row(/Annual audit/);
  await user.click(screen.getByRole("button", { name: "Add deal" }));
  expect(await screen.findByRole("heading", { name: "Add deal" })).toBeInTheDocument();
  expect(screen.getByLabelText(/^Name/)).toHaveValue("");
});

test("deleting says what goes with the deal, then removes it from the table", async () => {
  let deals = [late, orphan];
  const { user, sent } = start({
    "GET /deals": () => deals,
    "DELETE /deals/7": () => {
      deals = [orphan];
      return null;
    },
  });
  await user.click(await screen.findByRole("button", { name: "Delete Fleet tracking rollout" }));
  const dialog = await screen.findByRole("alertdialog", { name: "Delete Fleet tracking rollout?" });
  expect(dialog).toHaveTextContent("Its 2 activities and its stage history will be deleted too. This can't be undone.");
  await user.click(within(dialog).getByRole("button", { name: "Delete deal" }));
  await waitFor(() => expect(screen.queryByRole("link", { name: "Fleet tracking rollout" })).not.toBeInTheDocument());
  expect(sent).toEqual([{ method: "DELETE", path: "/deals/7", body: undefined }]);
  expect(screen.getByRole("status")).toHaveTextContent("Deal deleted");
});

test("cancelling a delete, or a refused one, keeps the deal", async () => {
  const { user, sent } = start({ "DELETE /deals/8": refusal(500, "That didn't work. Try again.") });
  await user.click(await screen.findByRole("button", { name: "Delete Annual audit" }));
  expect(await screen.findByRole("alertdialog")).toHaveTextContent(
    "Its revenue will no longer count on the dashboard.",
  );
  await user.click(screen.getByRole("button", { name: "Cancel" }));
  expect(sent).toEqual([]);

  await user.click(screen.getByRole("button", { name: "Delete Annual audit" }));
  await user.click(await screen.findByRole("button", { name: "Delete deal" }));
  expect(await screen.findByRole("alert")).toHaveTextContent("That didn't work. Try again.");
  expect(screen.getByText("Annual audit")).toBeInTheDocument();
});

test("with no deals, it says what goes here and offers to add the first", async () => {
  const { user } = start({ "GET /deals": [] });
  expect(await screen.findByText("Your deals go here.")).toBeInTheDocument();
  await user.click(screen.getByRole("button", { name: "Add your first deal" }));
  expect(await screen.findByRole("heading", { name: "Add deal" })).toBeInTheDocument();
});

test("while loading it says so", () => {
  start({ "GET /deals": never });
  expect(screen.getByLabelText("Loading")).toHaveAttribute("aria-busy", "true");
});

test("when the server can't be reached it says so, and Try again loads the deals", async () => {
  let online = false;
  const { user } = start({ "GET /deals": () => (online ? [orphan] : offline()) });
  expect(await screen.findByRole("alert")).toHaveTextContent("Accountable's server can't be reached.");
  online = true;
  await user.click(screen.getByRole("button", { name: "Try again" }));
  expect(await screen.findByRole("link", { name: "Annual audit" })).toBeInTheDocument();
});

import { screen, within } from "@testing-library/react";
import { afterEach, expect, test, vi } from "vitest";
import { NETWORK_MESSAGE } from "@/api/client";
import { activity, pretendServer, renderWithApp, type Replies } from "@/test/contactsOrgs";
import { Timeline } from "./Timeline";

afterEach(() => vi.unstubAllGlobals());

function openTimeline(replies: Replies, kind: "contact" | "deal" = "contact") {
  const sent = pretendServer(replies);
  const user = renderWithApp(<Timeline kind={kind} id={5} name="Dana Whitfield" />);
  return { user, sent, replies };
}

test("an empty timeline says what to log", async () => {
  openTimeline({ "GET /contacts/5/timeline": [] });
  expect(screen.getByLabelText("Loading")).toBeInTheDocument();
  expect(await screen.findByText("Nothing logged yet.")).toBeInTheDocument();
  expect(screen.getByText(/Activities with Dana Whitfield/)).toBeInTheDocument();
});

test("when it can't be loaded, Try again loads it", async () => {
  const { user, replies } = openTimeline({ "GET /contacts/5/timeline": "offline" });
  expect(await screen.findByRole("alert")).toHaveTextContent(NETWORK_MESSAGE);
  replies["GET /contacts/5/timeline"] = [activity()];
  await user.click(screen.getByRole("button", { name: "Try again" }));
  expect(await screen.findByText("Agreed the start date")).toBeInTheDocument();
});

test.each([
  ["contact", { contact_id: 5 }],
  ["deal", { deal_id: 5 }],
] as const)("an activity logged on a %s belongs to it", async (kind, owner) => {
  const { user, sent } = openTimeline({ [`GET /${kind}s/5/timeline`]: [], "POST /activities": activity() }, kind);
  await user.click(await screen.findByRole("button", { name: "Log activity" }));
  const dialog = screen.getByRole("dialog", { name: "Log activity" });
  await user.click(within(dialog).getByRole("radio", { name: "Email" }));
  await user.type(within(dialog).getByLabelText(/^Description/), "Sent the quote");
  await user.click(within(dialog).getByRole("button", { name: "Log activity" }));
  expect(await screen.findByText("Email logged")).toBeInTheDocument();
  expect(sent).toHaveLength(1);
  expect(sent[0]).toMatchObject({
    method: "POST",
    path: "/activities",
    body: { ...owner, type: "email", description: "Sent the quote", follow_up_date: null },
  });
});

test("Edit opens the activity in the form", async () => {
  const { user } = openTimeline({ "GET /contacts/5/timeline": [activity()] });
  await user.click(await screen.findByRole("button", { name: "Edit activity: Agreed the start date" }));
  const dialog = screen.getByRole("dialog", { name: "Edit activity" });
  expect(within(dialog).getByLabelText(/^Description/)).toHaveValue("Agreed the start date");
  await user.click(within(dialog).getByRole("button", { name: "Cancel" }));
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
});

test.each([
  [false, "Mark done: Agreed the start date", "Follow-up marked done"],
  [true, "Mark not done: Agreed the start date", "Follow-up marked not done"],
])("a follow-up whose done is %s can be switched", async (done, button, message) => {
  const { user, sent } = openTimeline({
    "GET /contacts/5/timeline": [activity({ follow_up_done: done })],
    "PATCH /activities/11": activity(),
  });
  await user.click(await screen.findByRole("button", { name: button }));
  expect(await screen.findByText(message)).toBeInTheDocument();
  expect(sent).toEqual([{ method: "PATCH", path: "/activities/11", body: { follow_up_done: !done } }]);
});

test("when marking done fails, a message says why", async () => {
  const { user } = openTimeline({ "GET /contacts/5/timeline": [activity()], "PATCH /activities/11": "offline" });
  await user.click(await screen.findByRole("button", { name: /^Mark done/ }));
  expect(await screen.findByText(NETWORK_MESSAGE)).toBeInTheDocument();
});

test("deleting quotes the activity, shortened when it's long", async () => {
  const long = "a".repeat(81);
  const { user, sent } = openTimeline({
    "GET /contacts/5/timeline": [activity(), activity({ id: 12, description: long, follow_up_date: null })],
    "DELETE /activities/11": null,
  });
  await user.click(await screen.findByRole("button", { name: `Delete activity: ${long}` }));
  expect(screen.getByRole("alertdialog")).toHaveTextContent(`“${"a".repeat(80)}…” will be deleted.`);
  await user.click(screen.getByRole("button", { name: "Cancel" }));

  await user.click(screen.getByRole("button", { name: "Delete activity: Agreed the start date" }));
  expect(screen.getByRole("alertdialog")).toHaveTextContent(
    "“Agreed the start date” will be deleted. This can't be undone.",
  );
  await user.click(screen.getByRole("button", { name: "Delete activity" }));
  expect(await screen.findByText("Activity deleted")).toBeInTheDocument();
  expect(sent).toEqual([{ method: "DELETE", path: "/activities/11", body: undefined }]);
});

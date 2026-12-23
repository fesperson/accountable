// What the deal form sends when it's saved, and what it says when it can't be. DealDialog.test.tsx covers its fields.
import { act, screen, waitFor, within } from "@testing-library/react";
import { useState } from "react";
import { afterEach, describe, expect, test, vi } from "vitest";
import type { Deal, Stage } from "@/api/types";
import {
  makeContact,
  makeDeal,
  makeOrganization,
  never,
  offline,
  open,
  refusal,
  serve,
  stages,
  TODAY,
} from "@/test/dealsDashboard";
import { DealDialog } from "./DealDialog";

afterEach(() => vi.unstubAllGlobals());

const organizations = [makeOrganization(), makeOrganization({ id: 2, name: "Cobalt Dental", industry: null })];
const contacts = [
  makeContact(),
  makeContact({ id: 12, name: "Rui Tavares", organization_id: 2, organization_name: "Cobalt Dental" }),
];

type Props = Partial<Parameters<typeof DealDialog>[0]>;

function start(props: Props = {}, routes: Record<string, unknown> = {}) {
  const sent = serve({
    "GET /organizations": organizations,
    "GET /contacts": contacts,
    "POST /deals": {},
    "PATCH /deals/7": {},
    ...routes,
  });
  const onOpenChange = vi.fn();
  const user = open(<DealDialog open onOpenChange={onOpenChange} {...props} />);
  return { user, sent, onOpenChange };
}
type User = ReturnType<typeof start>["user"];

const field = (name: RegExp) => screen.getByLabelText(name);
const NAME = /^Name/;
const STAGE = /^Stage/;
const VALUE = /^Value/;
const PROBABILITY = /^Probability/;
const EXPECTED = /^Expected close date/;
const ACTUAL = /^Actual close date/;

async function retype(user: User, name: RegExp, text: string) {
  await user.clear(field(name));
  if (text) await user.type(field(name), text);
}
/** Chooses from one of the searchable lists, once its records have loaded. */
async function pick(user: User, label: RegExp, option: RegExp) {
  await user.click(screen.getByRole("combobox", { name: label }));
  await user.click(await screen.findByRole("option", { name: option }));
}
const save = (user: User, label = "Save") => user.click(screen.getByRole("button", { name: label }));

describe("adding", () => {
  test("an open deal sends its probability and expected date, then closes with a message", async () => {
    const { user, sent, onOpenChange } = start();
    await user.type(field(NAME), "Route planning");
    await pick(user, /Organization/, /Harbor Lane Freight/);
    await pick(user, /Main contact/, /Dana Whitfield/);
    await user.selectOptions(field(STAGE), "qualified");
    await user.type(field(VALUE), "$48,000.50");
    await user.type(field(EXPECTED), "2027-03-01");
    await save(user, "Add deal");

    await waitFor(() => expect(onOpenChange).toHaveBeenCalledWith(false));
    expect(sent).toEqual([
      {
        method: "POST",
        path: "/deals",
        body: {
          name: "Route planning",
          organization_id: 1,
          main_contact_id: 11,
          stage: "qualified",
          value_cents: 4_800_050,
          probability: 25,
          expected_close_date: "2027-03-01",
        },
      },
    ]);
    expect(screen.getByRole("status")).toHaveTextContent("Deal added");
  });

  test("with the probability, date and organization left empty, they're left for the server to answer", async () => {
    const { user, sent } = start();
    await user.type(field(NAME), "Bare deal");
    await user.type(field(VALUE), "10");
    await user.clear(field(PROBABILITY));
    await save(user, "Add deal");
    await waitFor(() => expect(sent).toHaveLength(1));
    expect(sent[0].body).toEqual({ name: "Bare deal", main_contact_id: null, stage: "new", value_cents: 1000 });
  });

  test.each<[Stage, string]>([
    ["won", "2026-12-18"],
    ["lost", TODAY],
  ])("a %s deal sends its actual date and no probability or expected date", async (stage, date) => {
    const { user, sent } = start({ organizationId: 2 });
    await user.type(field(NAME), "Old sale");
    await user.type(field(VALUE), "900");
    await user.selectOptions(field(STAGE), stage);
    expect(field(ACTUAL)).toHaveValue(TODAY);
    await retype(user, ACTUAL, date);
    await save(user, "Add deal");
    await waitFor(() => expect(sent).toHaveLength(1));
    expect(sent[0].body).toEqual({
      name: "Old sale",
      organization_id: 2,
      main_contact_id: null,
      stage,
      value_cents: 90_000,
      actual_close_date: date,
    });
  });

  test("a closed deal with its date cleared sends no date, so the server can ask for it", async () => {
    const { user, sent } = start({ stage: "won", organizationId: 1 });
    await user.type(field(NAME), "Undated");
    await user.type(field(VALUE), "1");
    await user.clear(field(ACTUAL));
    await save(user, "Add deal");
    await waitFor(() => expect(sent).toHaveLength(1));
    expect(sent[0].body).toMatchObject({ stage: "won", actual_close_date: null });
  });

  test("a date already given is kept when going between Won and Lost", async () => {
    const { user } = start({ stage: "won" });
    await retype(user, ACTUAL, "2026-12-01");
    await user.selectOptions(field(STAGE), "lost");
    expect(field(ACTUAL)).toHaveValue("2026-12-01");
    expect(screen.getByText("Always 0% when Lost")).toBeInTheDocument();
  });

  test("from a contact's page, the organization and main contact are filled in", async () => {
    const { user, sent } = start({ organizationId: 1, contactId: 11 });
    await waitFor(() =>
      expect(screen.getByRole("combobox", { name: /Main contact/ })).toHaveTextContent("Dana Whitfield"),
    );
    expect(screen.getByRole("combobox", { name: /Organization/ })).toHaveTextContent("Harbor Lane Freight");
    await user.type(field(NAME), "From a contact");
    await user.type(field(VALUE), "5");
    await save(user, "Add deal");
    await waitFor(() => expect(sent).toHaveLength(1));
    expect(sent[0].body).toMatchObject({ organization_id: 1, main_contact_id: 11 });
  });

  test("the main contacts list puts the chosen organization's own people first", async () => {
    const { user } = start({ organizationId: 2 });
    await waitFor(() =>
      expect(screen.getByRole("combobox", { name: /Organization/ })).toHaveTextContent("Cobalt Dental"),
    );
    await user.click(screen.getByRole("combobox", { name: /Main contact/ }));
    const own = await screen.findByRole("group", { name: "At Cobalt Dental" });
    expect(within(own).getAllByRole("option")).toHaveLength(1);
    expect(within(own).getByRole("option")).toHaveTextContent("Rui Tavares");
    const others = screen.getByRole("group", { name: "Other organizations" });
    expect(within(others).getByRole("option")).toHaveTextContent("Dana Whitfield");
  });
});

describe("editing sends only what changed", () => {
  const change: Record<string, [Partial<Deal>, (user: User) => Promise<void>, Record<string, unknown>]> = {
    "the name": [{}, (user) => retype(user, NAME, "Phase 1"), { name: "Phase 1" }],
    "the organization": [{}, (user) => pick(user, /Organization/, /Cobalt Dental/), { organization_id: 2 }],
    "a first organization, after the old one was deleted": [
      { organization_id: null, organization_name: null },
      (user) => pick(user, /Organization/, /Cobalt Dental/),
      { organization_id: 2 },
    ],
    "the main contact": [{}, (user) => pick(user, /Main contact/, /Rui Tavares/), { main_contact_id: 12 }],
    "the main contact, to none": [
      { main_contact_id: 11, main_contact_name: "Dana Whitfield" },
      (user) => pick(user, /Main contact/, /No contact/),
      { main_contact_id: null },
    ],
    "the value": [{}, (user) => retype(user, VALUE, "70,000"), { value_cents: 7_000_000 }],
    "the probability": [{}, (user) => retype(user, PROBABILITY, "65"), { probability: 65 }],
    "the expected date": [{}, (user) => retype(user, EXPECTED, "2027-04-30"), { expected_close_date: "2027-04-30" }],
    "the stage, with its usual probability": [
      {},
      async (user) => void (await user.selectOptions(field(STAGE), "negotiation")),
      { stage: "negotiation", probability: 75 },
    ],
    "the stage, when its usual probability is the one the deal had": [
      { probability: 75 },
      async (user) => void (await user.selectOptions(field(STAGE), "negotiation")),
      { stage: "negotiation", probability: 75 },
    ],
    "a won deal's actual date": [
      { stage: "won", probability: 100, actual_close_date: "2026-12-10" },
      (user) => retype(user, ACTUAL, "2026-12-11"),
      { actual_close_date: "2026-12-11" },
    ],
    "a won deal's actual date, cleared": [
      { stage: "won", probability: 100, actual_close_date: "2026-12-10" },
      (user) => retype(user, ACTUAL, ""),
      { actual_close_date: null },
    ],
    "a won deal, reopened": [
      { stage: "won", probability: 100, actual_close_date: "2026-12-10" },
      async (user) => void (await user.selectOptions(field(STAGE), "proposal")),
      { stage: "proposal", probability: 50 },
    ],
    "nothing, when the probability is cleared": [{}, (user) => retype(user, PROBABILITY, ""), {}],
    "nothing, when nothing was touched": [{}, async () => {}, {}],
  };

  test.each(Object.keys(change))("%s", async (name) => {
    const [before, edit, body] = change[name];
    const { user, sent, onOpenChange } = start({ deal: makeDeal(before) });
    await edit(user);
    await save(user);
    await waitFor(() => expect(onOpenChange).toHaveBeenCalledWith(false));
    expect(sent).toEqual([{ method: "PATCH", path: "/deals/7", body }]);
    expect(screen.getByRole("status")).toHaveTextContent("Deal saved");
  });

  test.each<["won" | "lost", string]>([
    ["won", "Move to Won"],
    ["lost", "Move to Lost"],
  ])("moving to %s sends the stage and the date given in the second dialog", async (stage, button) => {
    const { user, sent } = start({ deal: makeDeal() });
    await user.selectOptions(field(STAGE), stage);
    expect(await screen.findByRole("heading", { name: `When was it ${stage}?` })).toBeInTheDocument();
    expect(sent).toEqual([]);
    await retype(user, ACTUAL, "2026-12-15");
    await user.click(screen.getByRole("button", { name: button }));

    expect(await screen.findByLabelText(STAGE)).toHaveValue(stage);
    expect(field(ACTUAL)).toHaveValue("2026-12-15");
    expect(field(PROBABILITY)).toHaveValue(stage === "won" ? "100" : "0");
    await save(user);
    await waitFor(() => expect(sent).toHaveLength(1));
    expect(sent[0].body).toEqual({ stage, actual_close_date: "2026-12-15" });
  });
});

describe("when it can't be saved", () => {
  test.each([
    ["", "Enter a value."],
    ["lots", "Enter an amount in dollars, such as 48,000."],
    ["-5", "Enter an amount in dollars, such as 48,000."],
  ])("a value of '%s' is refused before anything is sent", async (value, message) => {
    const { user, sent, onOpenChange } = start({ deal: makeDeal() });
    await retype(user, VALUE, value);
    await save(user);
    expect(await screen.findByText(message)).toBeInTheDocument();
    expect(field(VALUE)).toBeInvalid();
    expect(field(VALUE)).toHaveAccessibleDescription(message);
    expect(sent).toEqual([]);
    expect(onOpenChange).not.toHaveBeenCalled();
  });

  test("the server's messages show beside their fields, and what was typed stays", async () => {
    const fields = {
      name: "Enter a name.",
      organization_id: "Choose an organization.",
      value_cents: "That's too much.",
      expected_close_date: "Enter a date.",
    };
    const { user, onOpenChange } = start({}, { "POST /deals": refusal(422, "Check the form.", fields) });
    await user.type(field(VALUE), "99");
    await save(user, "Add deal");
    expect(await screen.findByText("Enter a name.")).toBeInTheDocument();
    expect(field(NAME)).toHaveAccessibleDescription("Enter a name.");
    expect(screen.getByRole("combobox", { name: /Organization/ })).toHaveAccessibleDescription(
      "Choose an organization.",
    );
    expect(field(VALUE)).toHaveAccessibleDescription("That's too much.");
    expect(field(EXPECTED)).toHaveAccessibleDescription("Enter a date.");
    expect(screen.queryByText("Check the form.")).not.toBeInTheDocument();
    expect(field(VALUE)).toHaveValue("99");
    expect(onOpenChange).not.toHaveBeenCalled();
  });

  test("a probability the server refuses says so beside it, until a new stage is chosen", async () => {
    const reply = refusal(422, "Check the form.", { probability: "Enter a number from 0 to 100." });
    const { user } = start({ deal: makeDeal() }, { "PATCH /deals/7": reply });
    await retype(user, PROBABILITY, "400");
    await save(user);
    expect(await screen.findByText("Enter a number from 0 to 100.")).toBeInTheDocument();
    await user.selectOptions(field(STAGE), "new");
    expect(screen.queryByText("Enter a number from 0 to 100.")).not.toBeInTheDocument();
  });

  test("a closed deal's actual date can be refused too", async () => {
    const reply = refusal(422, "Check the form.", { actual_close_date: "This can't be in the future." });
    const { user } = start({ stage: "won", organizationId: 1 }, { "POST /deals": reply });
    await user.type(field(VALUE), "1");
    await save(user, "Add deal");
    expect(await screen.findByText("This can't be in the future.")).toBeInTheDocument();
    expect(field(ACTUAL)).toBeInvalid();
  });

  test("an error with no field shows at the top, and saving again clears it", async () => {
    let online = false;
    const { user, onOpenChange } = start({ deal: makeDeal() }, { "PATCH /deals/7": () => (online ? {} : offline()) });
    await save(user);
    expect(await screen.findByRole("alert")).toHaveTextContent("Accountable's server can't be reached.");
    expect(onOpenChange).not.toHaveBeenCalled();
    online = true;
    await save(user);
    await waitFor(() => expect(onOpenChange).toHaveBeenCalledWith(false));
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  test("the button can't be pressed twice while it's saving", async () => {
    const { user } = start({ deal: makeDeal() }, { "PATCH /deals/7": never });
    await save(user);
    expect(await screen.findByRole("button", { name: "Saving…" })).toBeDisabled();
  });
});

test("Cancel closes the form and sends nothing", async () => {
  const { user, sent, onOpenChange } = start({ deal: makeDeal() });
  await retype(user, NAME, "Something else");
  await user.click(screen.getByRole("button", { name: "Cancel" }));
  expect(onOpenChange).toHaveBeenCalledWith(false);
  expect(sent).toEqual([]);
});

test("a deal whose organization was deleted can be saved without one", async () => {
  const { user, sent } = start({ deal: makeDeal({ organization_id: null, organization_name: null }) });
  expect(screen.getByRole("combobox", { name: "Organization" })).toHaveTextContent("No organization");
  await retype(user, NAME, "Still going");
  await save(user);
  await waitFor(() => expect(sent).toHaveLength(1));
  expect(sent[0].body).toEqual({ name: "Still going" });
});

test("with no organizations yet, it says to add one first and links there", async () => {
  const { user, onOpenChange } = start({}, { "GET /organizations": [] });
  expect(await screen.findByRole("heading", { name: "Add an organization first" })).toBeInTheDocument();
  expect(screen.queryByLabelText(NAME)).not.toBeInTheDocument();
  await user.click(screen.getByRole("button", { name: "Cancel" }));
  expect(onOpenChange).toHaveBeenCalledWith(false);
  await user.click(screen.getByRole("link", { name: "Add an organization" }));
  expect(screen.getByTestId("address")).toHaveTextContent("/organizations?add=1");
});

describe("while the form is open", () => {
  test("today's date arriving late doesn't lose what was typed", async () => {
    let reply: (value: unknown) => void = () => {};
    serve({ "GET /organizations": organizations, "GET /stages": () => new Promise((resolve) => (reply = resolve)) });
    const user = open(<DealDialog open onOpenChange={vi.fn()} stage="won" />, { stagesLoaded: false });
    await user.type(field(NAME), "Route planning");
    // A date this computer can't have, so the arrival always changes it
    await act(async () => reply({ ...stages, today: "2020-01-31" }));
    await waitFor(() => expect(field(ACTUAL)).toHaveAttribute("max", "2020-01-31"));
    expect(field(NAME)).toHaveValue("Route planning");
  });

  test("a refresh that changes the deal keeps what was typed, and saving sends only that", async () => {
    const sent = serve({ "GET /organizations": organizations, "PATCH /deals/7": {} });
    let refresh: (deal: Deal) => void = () => {};
    function Page() {
      const [deal, setDeal] = useState(makeDeal());
      refresh = setDeal;
      return <DealDialog open onOpenChange={vi.fn()} deal={deal} />;
    }
    const user = open(<Page />);
    await retype(user, NAME, "Route planning");
    // Another tab changed the value. This form didn't, so it mustn't send the old value back
    act(() => refresh(makeDeal({ value_cents: 9_900_000 })));
    expect(field(NAME)).toHaveValue("Route planning");
    await save(user);
    await waitFor(() => expect(sent).toHaveLength(1));
    expect(sent[0].body).toEqual({ name: "Route planning" });
  });
});

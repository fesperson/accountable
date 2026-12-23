// The board as a person uses it, with cards moved by the keyboard. The drag library makes each card a
// button. The browser tests in e2e/ cover the mouse.
import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import type { Deal, Stage } from "@/api/types";
import { STAGES } from "@/lib/stages";
import { makeDeal, makeOrganization, never, offline, open, refusal, serve, TODAY } from "@/test/dealsDashboard";
import { PipelinePage } from "./PipelinePage";

const COLUMN_WIDTH = 200;
const CARD_HEIGHT = 100;

/** jsdom doesn't lay anything out, and the board works out moves from positions, so this gives it the real shape. */
function layOut(this: Element): DOMRect {
  const list = this.closest('[data-testid="column-list"]');
  if (!list) return new DOMRect(0, 0, COLUMN_WIDTH * STAGES.length, 800);
  const column = screen.getAllByTestId("column-list").indexOf(list as HTMLElement);
  const card = this.closest("a");
  if (!card) return new DOMRect(column * COLUMN_WIDTH, 0, COLUMN_WIDTH, 700);
  const index = within(list as HTMLElement)
    .getAllByTestId("deal-card")
    .indexOf(card);
  return new DOMRect(column * COLUMN_WIDTH, index * CARD_HEIGHT, COLUMN_WIDTH, CARD_HEIGHT);
}

beforeEach(() => {
  vi.spyOn(Element.prototype, "getBoundingClientRect").mockImplementation(layOut);
  // A card can only move to a column that's inside the window
  vi.spyOn(Element.prototype, "clientWidth", "get").mockReturnValue(COLUMN_WIDTH * STAGES.length);
  vi.spyOn(Element.prototype, "clientHeight", "get").mockReturnValue(800);
});
afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

const deals: Deal[] = [
  makeDeal({ id: 1, name: "Alpha", stage: "proposal", position: 0, value_cents: 1_000_000, probability: 50 }),
  makeDeal({ id: 2, name: "Beta", stage: "proposal", position: 1, value_cents: 2_000_000, probability: 50 }),
  makeDeal({
    id: 3,
    name: "Gamma",
    stage: "negotiation",
    value_cents: 4_000_000,
    probability: 75,
    is_late: true,
    close_date: "2026-12-01",
    organization_name: null,
  }),
  makeDeal({
    id: 4,
    name: "Delta",
    stage: "won",
    value_cents: 500_000,
    probability: 100,
    actual_close_date: "2026-12-05",
    close_date: "2026-12-05",
  }),
];

function start(routes: Record<string, unknown> = {}) {
  const sent = serve({ "GET /deals": deals, "GET /organizations": [makeOrganization()], ...routes });
  return { sent, user: open(<PipelinePage />, { path: "/pipeline" }) };
}

const column = (name: string) => within(screen.getByRole("region", { name: new RegExp(`^${name}, `) }));
const cards = (name: string) =>
  column(name)
    .queryAllByRole("heading", { level: 3 })
    .map((heading) => heading.textContent);
const figure = (label: string) => screen.getByText(label, { selector: "dt" }).nextElementSibling;

/** Picks a card up with the space bar, presses the arrow keys, and drops it with the space bar. */
async function drag(name: RegExp, ...arrows: ("ArrowRight" | "ArrowLeft" | "ArrowUp" | "ArrowDown")[]) {
  const codes = { ArrowLeft: 37, ArrowUp: 38, ArrowRight: 39, ArrowDown: 40 };
  const card = await screen.findByRole("button", { name });
  card.focus();
  fireEvent.keyDown(card, { key: " ", keyCode: 32 });
  for (const key of arrows) fireEvent.keyDown(card, { key, keyCode: codes[key] });
  fireEvent.keyDown(card, { key: " ", keyCode: 32 });
  // The board waits for the card to finish sliding into place, which jsdom never reports
  const dropping = screen.queryByRole("button", { name });
  if (dropping) fireEvent.transitionEnd(dropping, { propertyName: "transform" });
}

describe("what the board shows", () => {
  test("the cards are in their columns, in order, with the figures above them", async () => {
    start();
    await screen.findByRole("button", { name: /^Alpha/ });
    expect(cards("Proposal")).toEqual(["Alpha", "Beta"]);
    expect(cards("Negotiation")).toEqual(["Gamma"]);
    expect(cards("Won")).toEqual(["Delta"]);
    expect(cards("Lost")).toEqual([]);
    expect(column("Proposal").getByText("$30,000")).toBeInTheDocument();
    expect(column("Proposal").getByText("$15,000")).toBeInTheDocument();
    // Open deals only: 10,000 + 20,000 + 40,000, and 5,000 + 10,000 + 30,000
    expect(figure("Open pipeline")).toHaveTextContent("$70,000");
    expect(figure("Expected revenue")).toHaveTextContent("$45,000");
  });

  test("a card opens its deal, and says when it's late or has no organization", async () => {
    const { user } = start();
    const card = await screen.findByRole("button", {
      name: "Gamma, no organization, $40,000, 75%, Dec 1, 2026, late",
    });
    expect(within(card).getByText("No organization")).toBeInTheDocument();
    expect(within(card).getByText("Late")).toBeInTheDocument();
    await user.click(card);
    expect(screen.getByTestId("address")).toHaveTextContent("/deals/3");
  });

  test("Add deal in a column starts the form at that stage", async () => {
    const { user } = start();
    await user.click(await screen.findByRole("button", { name: "Add deal to Negotiation" }));
    expect(await screen.findByLabelText(/^Stage/)).toHaveValue("negotiation");
    await user.click(screen.getByRole("button", { name: "Cancel" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
  });

  test("while loading it says so", () => {
    start({ "GET /deals": never });
    expect(screen.getByLabelText("Loading")).toHaveAttribute("aria-busy", "true");
    expect(screen.queryByText("Open pipeline")).not.toBeInTheDocument();
  });

  test("when the server can't be reached it says so, and Try again loads the board", async () => {
    let online = false;
    const { user } = start({ "GET /deals": () => (online ? deals : offline()) });
    expect(await screen.findByRole("alert")).toHaveTextContent("Accountable's server can't be reached.");
    online = true;
    await user.click(screen.getByRole("button", { name: "Try again" }));
    expect(await screen.findByRole("button", { name: /^Alpha/ })).toBeInTheDocument();
  });
});

describe("moving a card", () => {
  test("down its own column sends the new order", async () => {
    const { sent } = start({ "POST /deals/1/move": never });
    await drag(/^Alpha/, "ArrowDown");
    await waitFor(() => expect(cards("Proposal")).toEqual(["Beta", "Alpha"]));
    expect(sent).toEqual([{ method: "POST", path: "/deals/1/move", body: { stage: "proposal", before_id: null } }]);
  });

  test("to another open stage changes the card and the figures at once", async () => {
    const { sent } = start({ "POST /deals/1/move": never });
    await drag(/^Alpha/, "ArrowRight");
    await waitFor(() => expect(cards("Negotiation")).toEqual(["Alpha", "Gamma"]));
    expect(cards("Proposal")).toEqual(["Beta"]);
    expect(screen.getByRole("button", { name: /^Alpha/ })).toHaveAccessibleName(/75%/);
    expect(figure("Open pipeline")).toHaveTextContent("$70,000");
    expect(figure("Expected revenue")).toHaveTextContent("$47,500");
    expect(sent).toEqual([{ method: "POST", path: "/deals/1/move", body: { stage: "negotiation", before_id: 3 } }]);
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  test("and dropping it where it was sends nothing", async () => {
    const { sent } = start();
    await drag(/^Alpha/, "ArrowDown", "ArrowUp");
    expect(cards("Proposal")).toEqual(["Alpha", "Beta"]);
    expect(sent).toEqual([]);
  });

  test("goes back with the server's message when it's refused", async () => {
    start({ "POST /deals/1/move": refusal(422, "That card isn't in the column any more.") });
    await drag(/^Alpha/, "ArrowRight");
    await waitFor(() =>
      expect(screen.getByRole("status")).toHaveTextContent(
        "The deal couldn't be moved. That card isn't in the column any more.",
      ),
    );
    expect(cards("Proposal")).toEqual(["Alpha", "Beta"]);
    expect(cards("Negotiation")).toEqual(["Gamma"]);
    expect(figure("Expected revenue")).toHaveTextContent("$45,000");
  });
});

describe("moving a card to Won or Lost asks for the date first", () => {
  const moves: ["won" | "lost", string, "ArrowRight"[], number | null][] = [
    ["won", "Won", ["ArrowRight"], 4],
    ["lost", "Lost", ["ArrowRight", "ArrowRight"], null],
  ];

  test.each(moves)(
    "%s: the card is there while it asks, and confirming sends it",
    async (stage, name, arrows, before) => {
      const { user, sent } = start({ "POST /deals/3/move": never });
      await drag(/^Gamma/, ...arrows);
      const dialog = within(await screen.findByRole("dialog", { name: `When was it ${stage}?` }));
      expect(dialog.getByLabelText(/Actual close date/)).toHaveValue(TODAY);
      expect(sent).toEqual([]);

      fireEvent.change(dialog.getByLabelText(/Actual close date/), { target: { value: "2026-12-20" } });
      await user.click(dialog.getByRole("button", { name: `Move to ${name}` }));
      await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
      expect(sent).toEqual([
        {
          method: "POST",
          path: "/deals/3/move",
          body: { stage, before_id: before, actual_close_date: "2026-12-20" },
        },
      ]);
      expect(cards(name)).toContain("Gamma");
      expect(screen.getByRole("button", { name: /^Gamma/ })).toHaveAccessibleName(/Dec 20, 2026$/);
      expect(figure("Open pipeline")).toHaveTextContent("$30,000");
    },
  );

  test("cancelling puts the card and the figures back, and sends nothing", async () => {
    const { user, sent } = start();
    await drag(/^Gamma/, "ArrowRight");
    await user.click(await screen.findByRole("button", { name: "Cancel" }));
    await waitFor(() => expect(cards("Negotiation")).toEqual(["Gamma"]));
    expect(cards("Won")).toEqual(["Delta"]);
    expect(figure("Open pipeline")).toHaveTextContent("$70,000");
    expect(sent).toEqual([]);
  });

  test("a refusal after confirming puts the card back where it came from", async () => {
    const { user } = start({ "POST /deals/3/move": refusal(422, "The date can't be in the future.") });
    await drag(/^Gamma/, "ArrowRight");
    await user.click(await screen.findByRole("button", { name: "Move to Won" }));
    await waitFor(() => expect(screen.getByRole("status")).toHaveTextContent("The date can't be in the future."));
    expect(cards("Negotiation")).toEqual(["Gamma"]);
    expect(cards("Won")).toEqual(["Delta"]);
  });

  test("a won deal can be reopened without a date", async () => {
    const { sent } = start({ "POST /deals/4/move": never });
    await drag(/^Delta/, "ArrowLeft");
    await waitFor(() => expect(cards("Negotiation")).toContain("Delta"));
    const stage: Stage = "negotiation";
    expect(sent[0].body).toMatchObject({ stage });
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(figure("Open pipeline")).toHaveTextContent("$75,000");
  });
});

import { describe, expect, test } from "vitest";
import type { Deal, Stage } from "@/api/types";
import { boardFigures, columnFigures, expectedCents } from "./figures";

function deal(stage: Stage, value_cents: number, probability: number): Deal {
  return { stage, value_cents, probability } as Deal;
}

describe("figures", () => {
  test("rounded once at the end, as the backend does", () => {
    expect(expectedCents([deal("new", 1, 50), deal("new", 1, 50), deal("new", 1, 50)])).toBe(2);
    expect(expectedCents([deal("new", 1, 25), deal("new", 1, 25), deal("new", 1, 25)])).toBe(1);
    expect(expectedCents([deal("negotiation", 2_600_000, 85), deal("negotiation", 4_350_000, 75)])).toBe(
      2_210_000 + 3_262_500,
    );
    expect(expectedCents([])).toBe(0);
  });

  test("a column's count, total and expected", () => {
    const deals = [deal("proposal", 3_333_333, 50), deal("proposal", 1_000_000, 60), deal("new", 500, 10)];
    expect(columnFigures(deals, "proposal")).toEqual({ count: 2, totalCents: 4_333_333, expectedCents: 2_266_667 });
    expect(columnFigures(deals, "won")).toEqual({ count: 0, totalCents: 0, expectedCents: 0 });
  });

  test("the board counts open deals only", () => {
    const deals = [
      deal("new", 1_000_000, 10),
      deal("negotiation", 4_000_000, 75),
      deal("won", 5_000_000, 100),
      deal("lost", 700_000, 0),
    ];
    expect(boardFigures(deals)).toEqual({ count: 2, totalCents: 5_000_000, expectedCents: 3_100_000 });
  });
});

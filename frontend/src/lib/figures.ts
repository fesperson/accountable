// The board's figures, worked out in the browser so they change as soon as a card lands (P4, P5).
// Expected revenue uses the backend's rule: value times probability, added up, rounded once (half up).
import type { Deal, Stage } from "@/api/types";
import { isOpen } from "./stages";

export interface Figures {
  count: number;
  totalCents: number;
  expectedCents: number;
}

type Priced = Pick<Deal, "value_cents" | "probability">;

export function expectedCents(deals: Priced[]): number {
  const total = deals.reduce((sum, d) => sum + d.value_cents * d.probability, 0);
  return Math.floor((total + 50) / 100);
}

export function figures(deals: Priced[]): Figures {
  return {
    count: deals.length,
    totalCents: deals.reduce((sum, d) => sum + d.value_cents, 0),
    expectedCents: expectedCents(deals),
  };
}

export function columnFigures(deals: Deal[], stage: Stage): Figures {
  return figures(deals.filter((d) => d.stage === stage));
}

/** The top of the board counts open deals only. */
export function boardFigures(deals: Deal[]): Figures {
  return figures(deals.filter((d) => isOpen(d.stage)));
}

import { expect, test } from "vitest";
import { moneyTicks } from "./chartScale";

const dollars = (max: number) => moneyTicks(max * 100).map((cents) => cents / 100);

test.each([
  [0, [0, 50_000]],
  [50_000, [0, 50_000]],
  [50_001, [0, 50_000, 100_000]],
  [150_000, [0, 50_000, 100_000, 150_000]],
  [150_001, [0, 100_000, 200_000]],
  [640_000, [0, 250_000, 500_000, 750_000]],
  [150_000_000, [0, 50_000_000, 100_000_000, 150_000_000]],
  [400_000_000, [0, 150_000_000, 300_000_000, 450_000_000]],
])("an axis up to $%d has round steps that reach it", (max, ticks) => {
  expect(dollars(max)).toEqual(ticks);
});

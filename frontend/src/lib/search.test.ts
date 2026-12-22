import { expect, test } from "vitest";
import { matches, search } from "./search";

const rows = [
  { name: "Fleet tracking rollout", org: "Harbor Lane Freight", status: "lead" },
  { name: "Patient check-in kiosks", org: "Fernbank Clinics", status: "customer" },
  { name: "Delivery routing", org: "Harbor Lane Freight", status: "customer" },
];
const searchable = (r: (typeof rows)[number]) => [r.name, r.org];

test("ignores case", () => {
  expect(search(rows, "FERNBANK", searchable).map((r) => r.name)).toEqual(["Patient check-in kiosks"]);
});

test("every word must appear, in any searchable column", () => {
  expect(search(rows, "harbor routing", searchable).map((r) => r.name)).toEqual(["Delivery routing"]);
  expect(search(rows, "harbor kiosks", searchable)).toEqual([]);
  expect(search(rows, "  lane   fleet ", searchable).map((r) => r.name)).toEqual(["Fleet tracking rollout"]);
});

test("only searchable columns", () => {
  expect(search(rows, "customer", searchable)).toEqual([]);
});

test("an empty search matches everything, and missing values are skipped", () => {
  expect(search(rows, "", searchable)).toHaveLength(3);
  expect(matches("dana", [null, undefined, "Dana Whitfield"])).toBe(true);
});

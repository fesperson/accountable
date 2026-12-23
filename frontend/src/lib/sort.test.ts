import { describe, expect, test } from "vitest";
import { sortRows } from "./sort";

const rows = [
  { name: "beta", value: 300, stage: "won", date: "2026-12-01", title: "Owner" },
  { name: "Alpha", value: 100, stage: "new", date: null, title: null },
  { name: "gamma", value: 200, stage: "negotiation", date: "2027-01-05", title: "" },
  { name: "delta", value: 50, stage: "lost", date: "2026-11-20", title: "Accountant" },
];

describe("sortRows", () => {
  test("text in both directions, ignoring case", () => {
    expect(sortRows(rows, (r) => r.name, "text", "asc").map((r) => r.name)).toEqual([
      "Alpha",
      "beta",
      "delta",
      "gamma",
    ]);
    expect(sortRows(rows, (r) => r.name, "text", "desc").map((r) => r.name)).toEqual([
      "gamma",
      "delta",
      "beta",
      "Alpha",
    ]);
  });
  test("numbers", () => {
    expect(sortRows(rows, (r) => r.value, "number", "asc").map((r) => r.value)).toEqual([50, 100, 200, 300]);
    expect(sortRows(rows, (r) => r.value, "number", "desc").map((r) => r.value)).toEqual([300, 200, 100, 50]);
  });
  test("stages in pipeline order", () => {
    expect(sortRows(rows, (r) => r.stage, "stage", "asc").map((r) => r.stage)).toEqual([
      "new",
      "negotiation",
      "won",
      "lost",
    ]);
    expect(sortRows(rows, (r) => r.stage, "stage", "desc").map((r) => r.stage)).toEqual([
      "lost",
      "won",
      "negotiation",
      "new",
    ]);
  });
  test("empty values last in both directions", () => {
    expect(sortRows(rows, (r) => r.date, "date", "asc").map((r) => r.date)).toEqual([
      "2026-11-20",
      "2026-12-01",
      "2027-01-05",
      null,
    ]);
    expect(sortRows(rows, (r) => r.date, "date", "desc").map((r) => r.date)).toEqual([
      "2027-01-05",
      "2026-12-01",
      "2026-11-20",
      null,
    ]);
    expect(sortRows(rows, (r) => r.title, "text", "desc").map((r) => r.title)).toEqual([
      "Owner",
      "Accountant",
      null,
      "",
    ]);
  });
});

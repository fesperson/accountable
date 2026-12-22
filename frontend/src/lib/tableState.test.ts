import { expect, test } from "vitest";
import { DEFAULT_STATE, readTableState, writeTableState } from "./tableState";

test("search, filter, sort and page go into the address and come back out", () => {
  const state = { q: "harbor lane", status: "customer", sort: "value", direction: "desc" as const, page: 3 };
  const params = writeTableState(state);
  expect(params.toString()).toBe("q=harbor+lane&status=customer&sort=value%3Adesc&page=3");
  expect(readTableState(new URLSearchParams(params.toString()))).toEqual(state);
});

test("defaults leave the address clean", () => {
  expect(writeTableState(DEFAULT_STATE).toString()).toBe("");
  expect(readTableState(new URLSearchParams(""))).toEqual(DEFAULT_STATE);
});

test("ascending sort and bad pages", () => {
  expect(readTableState(new URLSearchParams("sort=name&page=0"))).toEqual({ ...DEFAULT_STATE, sort: "name", page: 1 });
  expect(readTableState(new URLSearchParams("page=abc")).page).toBe(1);
});

import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { ApiError } from "./api/client";
import { App, queryClient } from "./App";
import { contact, organization, pretendServer } from "./test/contactsOrgs";

beforeEach(() => {
  // jsdom can't scroll, and the app restores scroll positions
  vi.stubGlobal("scrollTo", vi.fn());
  queryClient.clear();
});
afterEach(() => vi.unstubAllGlobals());

test("the band's links open each section and mark the one that's open", async () => {
  pretendServer({ "GET /contacts": [contact()], "GET /organizations": [organization()], "GET /dashboard": "never" });
  render(<App />);
  const user = userEvent.setup();
  const link = (name: string) =>
    within(screen.getByRole("navigation", { name: "Sections" })).getByRole("link", { name });

  await user.click(link("Contacts"));
  expect(await screen.findByRole("link", { name: "Dana Whitfield" })).toBeInTheDocument();
  expect(link("Contacts")).toHaveAttribute("aria-current", "page");
  expect(link("Dashboard")).not.toHaveAttribute("aria-current");

  await user.click(link("Organizations"));
  expect(await screen.findByRole("heading", { level: 1, name: "Organizations" })).toBeInTheDocument();
  expect(window.location.pathname).toBe("/organizations");
});

test("a refusal isn't asked for again, and a network failure is tried once more", () => {
  const retry = queryClient.getDefaultOptions().queries?.retry as (count: number, error: Error) => boolean;
  expect(retry(0, new ApiError("Not found.", 404))).toBe(false);
  expect(retry(0, new ApiError("Can't be reached.", 0, {}, true))).toBe(true);
  expect(retry(1, new ApiError("Can't be reached.", 0, {}, true))).toBe(false);
});

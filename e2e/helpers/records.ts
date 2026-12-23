import { expect, type Page } from "@playwright/test";

/** Read from the API through the frontend's proxy, as the page does. */
export async function apiGet<T>(page: Page, path: string): Promise<T> {
  const reply = await page.request.get(`/api${path}`);
  expect(reply.ok(), `GET /api${path}`).toBeTruthy();
  return (await reply.json()) as T;
}

export interface OrgRow {
  id: number;
  name: string;
  industry: string | null;
  contact_count: number;
  deal_count: number;
  open_deal_count: number;
}
export interface ContactRow {
  id: number;
  name: string;
  status: string;
  organization_id: number | null;
  organization_name: string | null;
  deal_count: number;
  activity_count: number;
}
export interface DealRow {
  id: number;
  name: string;
  stage: string;
  probability: number;
  organization_id: number | null;
  organization_name: string | null;
  main_contact_id: number | null;
  main_contact_name: string | null;
  expected_close_date: string;
  actual_close_date: string | null;
  close_date: string;
  is_late: boolean;
  activity_count: number;
}

export const byName = <T extends { name: string }>(rows: T[], name: string) => {
  const row = rows.find((r) => r.name === name);
  expect(row, name).toBeTruthy();
  return row!;
};

/** "2026-12-19" as the app shows it: "Dec 19, 2026". */
export function shownDate(iso: string): string {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(y, m - 1, d).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
}

export const rows = (page: Page) => page.locator("main table tbody tr");
export const row = (page: Page, name: string) =>
  rows(page).filter({ has: page.getByRole("link", { name, exact: true }) });
export const firstColumn = (page: Page) => rows(page).locator("td:first-child").allTextContents();
export const rowCount = (page: Page) => page.getByTestId("row-count");
export const toast = (page: Page) => page.getByTestId("toast");
export const dialog = (page: Page, name: string | RegExp) => page.getByRole("dialog", { name });
export const alertDialog = (page: Page, name: string | RegExp) => page.getByRole("alertdialog", { name });

/** Choose a record in a picker by typing part of its name (F3). */
export async function pick(page: Page, label: RegExp, typed: string, option: string) {
  await page.getByRole("combobox", { name: label }).click();
  await page.keyboard.type(typed);
  await page.getByRole("option", { name: new RegExp(`^${option}`) }).click();
}

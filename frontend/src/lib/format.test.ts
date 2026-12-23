import { describe, expect, test } from "vitest";
import {
  addDays,
  daysBetween,
  followUpLabel,
  formatDate,
  money,
  moneyInput,
  moneyShort,
  parseMoney,
  percent,
  plural,
  when,
} from "./format";

describe("money", () => {
  test("whole dollars without cents", () => {
    expect(money(4_800_000)).toBe("$48,000");
    expect(money(0)).toBe("$0");
    expect(money(105_910_000)).toBe("$1,059,100");
  });
  test("cents only when there are any", () => {
    expect(money(4_800_050)).toBe("$48,000.50");
    expect(money(4_800_005)).toBe("$48,000.05");
  });
  test("short on axes", () => {
    expect(moneyShort(0)).toBe("$0");
    expect(moneyShort(5_000_000)).toBe("$50K");
    expect(moneyShort(14_200_000)).toBe("$142K");
    expect(moneyShort(120_000_000)).toBe("$1.2M");
    expect(moneyShort(100_000_000)).toBe("$1M");
  });
  test("typed into a form", () => {
    expect(parseMoney("48,000")).toBe(4_800_000);
    expect(parseMoney("$48,000.5")).toBe(4_800_050);
    expect(parseMoney("12.345")).toBeNull();
    expect(parseMoney("abc")).toBeNull();
    expect(parseMoney("")).toBeNull();
    expect(moneyInput(4_800_050)).toBe("48000.50");
    expect(moneyInput(4_800_000)).toBe("48000");
  });
});

describe("dates", () => {
  test("Dec 20, 2026 with no time zone shift", () => {
    expect(formatDate("2026-12-20")).toBe("Dec 20, 2026");
    expect(formatDate("2027-01-01")).toBe("Jan 1, 2027");
    expect(formatDate(null)).toBe("");
  });
  test("days between and adding days", () => {
    expect(daysBetween("2026-12-20", "2026-12-22")).toBe(2);
    expect(daysBetween("2026-12-31", "2027-01-01")).toBe(1);
    expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
    expect(addDays("2026-03-01", -1)).toBe("2026-02-28");
  });
  test("follow-ups say how far away they are", () => {
    expect(followUpLabel(-3)).toBe("3 days overdue");
    expect(followUpLabel(-1)).toBe("1 day overdue");
    expect(followUpLabel(0)).toBe("Today");
    expect(followUpLabel(1)).toBe("Tomorrow");
    expect(followUpLabel(2)).toBe("In 2 days");
  });
  test("when something happened", () => {
    const now = new Date(2026, 11, 22, 9, 40);
    expect(when(now.toISOString(), "2026-12-22")).toBe("Today, 9:40 AM");
    expect(when(new Date(2026, 11, 21, 16, 15).toISOString(), "2026-12-22")).toBe("Yesterday, 4:15 PM");
    expect(when(new Date(2026, 11, 18, 10, 0).toISOString(), "2026-12-22")).toBe("Dec 18, 2026");
  });
});

test("percent and plurals", () => {
  expect(percent(75)).toBe("75%");
  expect(plural(1, "deal")).toBe("1 deal");
  expect(plural(3, "deal")).toBe("3 deals");
  expect(plural(2, "activity", "activities")).toBe("2 activities");
});

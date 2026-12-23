// Money, dates and other formats (spec section 4, Formats).

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const MONTH_NAMES = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

/** $48,000, with cents only if there are any. */
export function money(cents: number): string {
  const negative = cents < 0;
  const abs = Math.abs(Math.round(cents));
  const dollars = Math.floor(abs / 100);
  const rest = abs % 100;
  const text = "$" + dollars.toLocaleString("en-US") + (rest ? "." + String(rest).padStart(2, "0") : "");
  return negative ? "-" + text : text;
}

/** Short money for chart axes: $0, $50K, $1.2M. */
export function moneyShort(cents: number): string {
  const dollars = cents / 100;
  const trim = (n: number) => (Number.isInteger(n) ? String(n) : n.toFixed(1).replace(/\.0$/, ""));
  if (Math.abs(dollars) >= 1_000_000_000) return "$" + trim(dollars / 1_000_000_000) + "B";
  if (Math.abs(dollars) >= 1_000_000) return "$" + trim(Math.round(dollars / 100_000) / 10) + "M";
  if (Math.abs(dollars) >= 1_000) return "$" + trim(Math.round(dollars / 100) / 10) + "K";
  return "$" + Math.round(dollars);
}

/** Dollars typed in a form, such as "48,000.50", to cents. Null if it isn't a number. */
export function parseMoney(text: string): number | null {
  const cleaned = text.replace(/[$,\s]/g, "");
  if (!/^\d+(\.\d{0,2})?$/.test(cleaned)) return null;
  const [whole, fraction = ""] = cleaned.split(".");
  return Number(whole) * 100 + Number(fraction.padEnd(2, "0"));
}

/** Cents to the text a form shows: 4800050 → "48000.50", 4800000 → "48000". */
export function moneyInput(cents: number): string {
  const rest = cents % 100;
  return String(Math.floor(cents / 100)) + (rest ? "." + String(rest).padStart(2, "0") : "");
}

/** Dec 20, 2026, from YYYY-MM-DD, without any time zone shift. */
export function formatDate(iso: string | null | undefined): string {
  if (!iso) return "";
  const [year, month, day] = iso.slice(0, 10).split("-").map(Number);
  return `${MONTHS[month - 1]} ${day}, ${year}`;
}

export function monthName(index: number): string {
  return MONTH_NAMES[index];
}

/** The local date of a time, as YYYY-MM-DD. */
export function localDate(time: string | Date): string {
  const d = typeof time === "string" ? new Date(time) : time;
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

/** Days from one YYYY-MM-DD date to another. */
export function daysBetween(from: string, to: string): number {
  const [a, b] = [from, to].map((iso) => {
    const [y, m, d] = iso.split("-").map(Number);
    return Date.UTC(y, m - 1, d);
  });
  return Math.round((b - a) / 86_400_000);
}

export function addDays(iso: string, days: number): string {
  const [y, m, d] = iso.split("-").map(Number);
  const t = new Date(Date.UTC(y, m - 1, d + days));
  return `${t.getUTCFullYear()}-${String(t.getUTCMonth() + 1).padStart(2, "0")}-${String(t.getUTCDate()).padStart(2, "0")}`;
}

function clock(d: Date): string {
  return d.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });
}

/** When something happened, in local time: "Today, 9:40 AM", "Yesterday, 4:15 PM" or "Dec 18, 2026". */
export function when(time: string, today: string, withTime = false): string {
  const d = new Date(time);
  const day = localDate(d);
  const ago = daysBetween(day, today);
  if (ago === 0) return `Today, ${clock(d)}`;
  if (ago === 1) return `Yesterday, ${clock(d)}`;
  return withTime ? `${formatDate(day)}, ${clock(d)}` : formatDate(day);
}

/** "3 days overdue", "1 day overdue", "Today", "Tomorrow", "In 2 days". */
export function followUpLabel(daysAway: number): string {
  if (daysAway < -1) return `${-daysAway} days overdue`;
  if (daysAway === -1) return "1 day overdue";
  if (daysAway === 0) return "Today";
  if (daysAway === 1) return "Tomorrow";
  return `In ${daysAway} days`;
}

export function percent(n: number): string {
  return `${n}%`;
}

export function plural(n: number, one: string, many = one + "s"): string {
  return `${n.toLocaleString("en-US")} ${n === 1 ? one : many}`;
}

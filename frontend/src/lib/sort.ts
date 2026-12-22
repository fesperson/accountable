// Sorting by a column: both directions, stages in pipeline order, empty values last either way (T2).
import { STAGES } from "./stages";

export type Direction = "asc" | "desc";
export type SortKind = "text" | "number" | "date" | "stage";
export type Value = string | number | null | undefined;

function isEmpty(value: Value): boolean {
  return value === null || value === undefined || value === "";
}

const collator = new Intl.Collator("en", { sensitivity: "base", numeric: true });

export function compareValues(a: Value, b: Value, kind: SortKind): number {
  if (kind === "stage") return STAGES.indexOf(a as never) - STAGES.indexOf(b as never);
  if (kind === "number") return (a as number) - (b as number);
  if (kind === "date") return String(a) < String(b) ? -1 : String(a) > String(b) ? 1 : 0;
  return collator.compare(String(a), String(b));
}

export function sortRows<T>(rows: T[], value: (row: T) => Value, kind: SortKind, direction: Direction): T[] {
  const sign = direction === "asc" ? 1 : -1;
  return rows
    .map((row, index) => ({ row, index, v: value(row) }))
    .sort((x, y) => {
      const emptyX = isEmpty(x.v);
      const emptyY = isEmpty(y.v);
      if (emptyX || emptyY) return emptyX === emptyY ? x.index - y.index : emptyX ? 1 : -1;
      return sign * compareValues(x.v, y.v, kind) || x.index - y.index;
    })
    .map((x) => x.row);
}

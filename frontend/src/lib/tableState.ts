// A table's search, filter, sort and page, kept in the address so going back restores them (T5).
import type { Direction } from "./sort";

export interface TableState {
  q: string;
  status: string;
  sort: string | null;
  direction: Direction;
  page: number;
}

export const DEFAULT_STATE: TableState = { q: "", status: "", sort: null, direction: "asc", page: 1 };

export function readTableState(params: URLSearchParams): TableState {
  const sort = params.get("sort");
  const [column, direction] = sort ? sort.split(":") : [null, "asc"];
  const page = Number(params.get("page") ?? "1");
  return {
    q: params.get("q") ?? "",
    status: params.get("status") ?? "",
    sort: column || null,
    direction: direction === "desc" ? "desc" : "asc",
    page: Number.isInteger(page) && page > 0 ? page : 1,
  };
}

export function writeTableState(state: TableState): URLSearchParams {
  const params = new URLSearchParams();
  if (state.q) params.set("q", state.q);
  if (state.status) params.set("status", state.status);
  if (state.sort) params.set("sort", state.direction === "desc" ? `${state.sort}:desc` : state.sort);
  if (state.page > 1) params.set("page", String(state.page));
  return params;
}

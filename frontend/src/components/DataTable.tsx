import { useMemo, type ReactNode } from "react";
import { Link, useSearchParams } from "react-router";
import { flexRender, getCoreRowModel, useReactTable, type ColumnDef } from "@tanstack/react-table";
import { ArrowDown, ArrowUp, ChevronLeft, ChevronRight, Pencil, Search, Trash2, X } from "lucide-react";
import { search } from "@/lib/search";
import { sortRows, type SortKind, type Value } from "@/lib/sort";
import { readTableState, writeTableState, type TableState } from "@/lib/tableState";
import { cn } from "@/lib/utils";
import { Button } from "./ui/button";
import { EmptyState } from "./States";

export const PAGE_SIZE = 50;

export interface Column<T> {
  id: string;
  header: string;
  value: (row: T) => Value;
  kind?: SortKind;
  cell?: (row: T) => ReactNode;
  align?: "left" | "right";
  className?: string;
}

export interface Filter<T> {
  label: string;
  options: { value: string; label: string; test: (row: T) => boolean }[];
}

/**
 * A table with search, sorting by heading, 50 rows a page, the count and both empty states (T1 to T6).
 * Its search, filter, sort and page live in the address, so going back restores them (T5).
 */
export function DataTable<T extends { id: number }>({
  rows,
  columns,
  searchable,
  rowLink,
  nameOf,
  onEdit,
  onDelete,
  noun,
  emptyTitle,
  emptyText,
  addLabel,
  onAdd,
  filter,
}: {
  rows: T[];
  columns: Column<T>[];
  searchable: (row: T) => (string | null | undefined)[];
  rowLink: (row: T) => string;
  nameOf: (row: T) => string;
  onEdit: (row: T) => void;
  onDelete: (row: T) => void;
  noun: { one: string; many: string };
  emptyTitle: string;
  emptyText: ReactNode;
  addLabel: string;
  onAdd: () => void;
  filter?: Filter<T>;
}) {
  const [params, setParams] = useSearchParams();
  const state = readTableState(params);
  const update = (change: Partial<TableState>) =>
    setParams(writeTableState({ ...state, ...change }), { replace: true });

  const filterOption = filter?.options.find((o) => o.value === state.status);
  const searched = useMemo(() => search(rows, state.q, searchable), [rows, state.q, searchable]);
  const filtered = useMemo(
    () => (filterOption ? searched.filter(filterOption.test) : searched),
    [searched, filterOption],
  );
  // With no sort chosen, the rows are in order of the first column, and its heading says so
  const sortId = state.sort ?? columns[0].id;
  const sortColumn = columns.find((c) => c.id === sortId);
  const sorted = useMemo(
    () => (sortColumn ? sortRows(filtered, sortColumn.value, sortColumn.kind ?? "text", state.direction) : filtered),
    [filtered, sortColumn, state.direction],
  );
  const pages = Math.max(1, Math.ceil(sorted.length / PAGE_SIZE));
  const page = Math.min(state.page, pages);
  const shown = useMemo(() => sorted.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE), [sorted, page]);

  const columnDefs = useMemo<ColumnDef<T>[]>(
    () => [
      ...columns.map((c, index) => ({
        id: c.id,
        header: c.header,
        cell: ({ row }: { row: { original: T } }) =>
          index === 0 ? (
            <Link
              to={rowLink(row.original)}
              className="font-semibold text-ink underline-offset-2 hover:text-green-text hover:underline"
            >
              {c.cell ? c.cell(row.original) : (c.value(row.original) ?? "")}
            </Link>
          ) : c.cell ? (
            c.cell(row.original)
          ) : (
            (c.value(row.original) ?? "")
          ),
      })),
      {
        id: "actions",
        header: "",
        cell: ({ row }) => (
          <div className="flex justify-end gap-1">
            <Button
              variant="ghost"
              size="icon"
              aria-label={`Edit ${nameOf(row.original)}`}
              title="Edit"
              onClick={() => onEdit(row.original)}
            >
              <Pencil size={16} aria-hidden />
            </Button>
            <Button
              variant="ghost"
              size="icon"
              className="text-raspberry-dark hover:bg-[color-mix(in_srgb,var(--color-raspberry)_12%,white)]"
              aria-label={`Delete ${nameOf(row.original)}`}
              title="Delete"
              onClick={() => onDelete(row.original)}
            >
              <Trash2 size={16} aria-hidden />
            </Button>
          </div>
        ),
      },
    ],
    [columns, rowLink, nameOf, onEdit, onDelete],
  );

  const table = useReactTable({
    data: shown,
    columns: columnDefs,
    getCoreRowModel: getCoreRowModel(),
    getRowId: (row) => String(row.id),
    manualSorting: true,
    manualPagination: true,
    manualFiltering: true,
  });

  if (rows.length === 0) {
    return <EmptyState title={emptyTitle} text={emptyText} action={<Button onClick={onAdd}>{addLabel}</Button>} />;
  }

  const first = sorted.length ? (page - 1) * PAGE_SIZE + 1 : 0;
  const last = Math.min(page * PAGE_SIZE, sorted.length);
  const hasQuery = Boolean(state.q.trim() || state.status);

  return (
    <div>
      <div className="mb-5 flex flex-wrap items-center gap-3">
        <label className="relative block w-[340px]">
          <span className="sr-only">Search {noun.many}</span>
          <Search
            size={16}
            className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-soft"
            aria-hidden
          />
          <input
            type="search"
            value={state.q}
            onChange={(e) => update({ q: e.target.value, page: 1 })}
            placeholder={`Search ${noun.many}`}
            className="h-10 w-full rounded-lg border border-outline bg-white pr-3 pl-9 text-[15px] placeholder:text-soft/70"
          />
        </label>
        {filter ? (
          <div role="group" aria-label={filter.label} className="flex gap-1 rounded-[10px] bg-light p-1">
            {[{ value: "", label: "All", test: () => true }, ...filter.options].map((option) => {
              const count = search(rows, state.q, searchable).filter(option.test).length;
              const active = (state.status || "") === option.value;
              return (
                <button
                  key={option.value || "all"}
                  type="button"
                  aria-pressed={active}
                  onClick={() => update({ status: option.value, page: 1 })}
                  className={cn(
                    "flex cursor-pointer items-center gap-1.5 rounded-lg px-3 py-1.5 text-[14px] font-semibold",
                    active ? "bg-white text-ink shadow-[0_1px_2px_rgba(7,59,76,.12)]" : "text-soft hover:text-ink",
                  )}
                >
                  {option.label}
                  <span className="num text-[12.5px] font-medium">{count}</span>
                </button>
              );
            })}
          </div>
        ) : null}
        <p className="num ml-auto text-[13.5px] text-soft" data-testid="row-count">
          {sorted.length
            ? `${first}–${last} of ${sorted.length.toLocaleString("en-US")}`
            : `0 of ${rows.length.toLocaleString("en-US")}`}
        </p>
      </div>

      {sorted.length === 0 ? (
        <div className="py-12 text-center">
          <p className="font-semibold">
            No {noun.many} match{state.q.trim() ? ` “${state.q.trim()}”` : ""}
            {filterOption ? ` in ${filterOption.label}` : ""}.
          </p>
          <p className="mt-1 text-soft">Check the spelling, or search for part of a name.</p>
          {hasQuery ? (
            <Button variant="secondary" className="mt-4" onClick={() => update({ q: "", status: "", page: 1 })}>
              <X size={16} aria-hidden />
              Clear search
            </Button>
          ) : null}
        </div>
      ) : (
        <table className="w-full border-collapse">
          <thead>
            {table.getHeaderGroups().map((group) => (
              <tr key={group.id}>
                {group.headers.map((header) => {
                  const column = columns.find((c) => c.id === header.id);
                  if (!column) return <th key={header.id} className="w-24" aria-label="Actions" />;
                  const active = sortId === column.id;
                  const right = column.align === "right";
                  return (
                    <th
                      key={header.id}
                      aria-sort={active ? (state.direction === "asc" ? "ascending" : "descending") : "none"}
                      className={cn(
                        "border-b border-mist pb-2.5 text-[13.5px] font-medium text-soft",
                        right ? "text-right" : "text-left",
                      )}
                    >
                      <button
                        type="button"
                        className={cn(
                          "inline-flex cursor-pointer items-center gap-1 hover:text-ink",
                          active && "font-semibold text-ink",
                          right && "flex-row-reverse",
                        )}
                        onClick={() =>
                          update({
                            sort: column.id,
                            direction: active && state.direction === "asc" ? "desc" : "asc",
                            page: 1,
                          })
                        }
                      >
                        {flexRender(header.column.columnDef.header, header.getContext())}
                        {active ? (
                          state.direction === "asc" ? (
                            <ArrowUp size={14} aria-hidden />
                          ) : (
                            <ArrowDown size={14} aria-hidden />
                          )
                        ) : (
                          <span className="w-3.5" aria-hidden />
                        )}
                      </button>
                    </th>
                  );
                })}
              </tr>
            ))}
          </thead>
          <tbody>
            {table.getRowModel().rows.map((row) => (
              <tr key={row.id} className="border-b border-light last:border-0 hover:bg-[#f7f9fa]">
                {row.getVisibleCells().map((cell) => {
                  const column = columns.find((c) => c.id === cell.column.id);
                  const right = column?.align === "right";
                  return (
                    <td
                      key={cell.id}
                      className={cn(
                        "py-2.5 pr-4 align-middle text-[14.5px] last:pr-0",
                        right && "num text-right",
                        column?.className,
                      )}
                    >
                      {flexRender(cell.column.columnDef.cell, cell.getContext())}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      )}

      {pages > 1 ? (
        <nav aria-label="Pages" className="mt-5 flex items-center justify-end gap-2">
          <Button variant="secondary" size="sm" disabled={page <= 1} onClick={() => update({ page: page - 1 })}>
            <ChevronLeft size={16} aria-hidden />
            Previous
          </Button>
          <span className="num px-2 text-[13.5px] text-soft">
            Page {page} of {pages}
          </span>
          <Button variant="secondary" size="sm" disabled={page >= pages} onClick={() => update({ page: page + 1 })}>
            Next
            <ChevronRight size={16} aria-hidden />
          </Button>
        </nav>
      ) : null}
    </div>
  );
}

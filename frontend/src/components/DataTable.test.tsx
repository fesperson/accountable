import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router";
import { expect, test, vi } from "vitest";
import { DataTable, type Column } from "./DataTable";

interface Row {
  id: number;
  name: string;
  city: string | null;
  value: number;
  status: string;
}

const COLUMNS: Column<Row>[] = [
  { id: "name", header: "Name", value: (r) => r.name },
  { id: "city", header: "City", value: (r) => r.city },
  { id: "value", header: "Value", value: (r) => r.value, kind: "number", align: "right" },
];
const searchable = (r: Row) => [r.name, r.city];
const rowLink = (r: Row) => `/things/${r.id}`;
const nameOf = (r: Row) => r.name;

function rows(n: number): Row[] {
  return Array.from({ length: n }, (_, i) => ({
    id: i + 1,
    name: `Thing ${String(i + 1).padStart(3, "0")}`,
    city: i % 2 ? "Lisbon" : null,
    value: (i * 37) % 101,
    status: i % 3 ? "open" : "closed",
  }));
}

function renderTable(data: Row[], onAdd = vi.fn(), onEdit = vi.fn(), onDelete = vi.fn(), route = "/things") {
  render(
    <MemoryRouter initialEntries={[route]}>
      <DataTable
        rows={data}
        columns={COLUMNS}
        searchable={searchable}
        rowLink={rowLink}
        nameOf={nameOf}
        onEdit={onEdit}
        onDelete={onDelete}
        noun={{ one: "thing", many: "things" }}
        emptyTitle="Things go here."
        emptyText="Add your first thing to start."
        addLabel="Add thing"
        onAdd={onAdd}
        filter={{
          label: "Status",
          options: [
            { value: "open", label: "Open", test: (r: Row) => r.status === "open" },
            { value: "closed", label: "Closed", test: (r: Row) => r.status === "closed" },
          ],
        }}
      />
    </MemoryRouter>,
  );
  return { onAdd, onEdit, onDelete };
}

test("50 rows a page with the count", async () => {
  renderTable(rows(312));
  expect(screen.getByTestId("row-count")).toHaveTextContent("1–50 of 312");
  expect(screen.getAllByRole("row")).toHaveLength(51);
  await userEvent.setup().click(screen.getByRole("button", { name: /Next/ }));
  expect(screen.getByTestId("row-count")).toHaveTextContent("51–100 of 312");
  expect(screen.getByText("Page 2 of 7")).toBeInTheDocument();
});

test("each row has edit and delete buttons, and the name links to the record", async () => {
  const { onEdit, onDelete } = renderTable(rows(3));
  const link = screen.getByRole("link", { name: "Thing 002" });
  expect(link).toHaveAttribute("href", "/things/2");
  const user = userEvent.setup();
  await user.click(screen.getByRole("button", { name: "Edit Thing 002" }));
  expect(onEdit).toHaveBeenCalledWith(expect.objectContaining({ id: 2 }));
  await user.click(screen.getByRole("button", { name: "Delete Thing 003" }));
  expect(onDelete).toHaveBeenCalledWith(expect.objectContaining({ id: 3 }));
});

test("clicking a heading sorts, again reverses, with empty values last", async () => {
  renderTable(rows(4));
  const user = userEvent.setup();
  await user.click(screen.getByRole("button", { name: "City" }));
  const cities = () =>
    screen
      .getAllByRole("row")
      .slice(1)
      .map((r) => within(r).getAllByRole("cell")[1].textContent);
  expect(cities()).toEqual(["Lisbon", "Lisbon", "", ""]);
  expect(screen.getByRole("columnheader", { name: /City/ })).toHaveAttribute("aria-sort", "ascending");
  await user.click(screen.getByRole("button", { name: "Value" }));
  await user.click(screen.getByRole("button", { name: "Value" }));
  const values = screen
    .getAllByRole("row")
    .slice(1)
    .map((r) => Number(within(r).getAllByRole("cell")[2].textContent));
  expect(values).toEqual([...values].sort((a, b) => b - a));
});

test("search and the filter work together, with counts", async () => {
  renderTable(rows(9));
  const user = userEvent.setup();
  await user.type(screen.getByRole("searchbox", { name: "Search things" }), "lisbon");
  expect(screen.getByTestId("row-count")).toHaveTextContent("1–4 of 4");
  const filter = screen.getByRole("group", { name: "Status" });
  expect(within(filter).getByRole("button", { name: /Closed/ })).toHaveTextContent("Closed1");
  await user.click(within(filter).getByRole("button", { name: /Closed/ }));
  expect(screen.getByTestId("row-count")).toHaveTextContent("1–1 of 1");
});

test("an empty table explains what goes there and has an add button", async () => {
  const { onAdd } = renderTable([]);
  expect(screen.getByText("Things go here.")).toBeInTheDocument();
  await userEvent.setup().click(screen.getByRole("button", { name: "Add thing" }));
  expect(onAdd).toHaveBeenCalled();
});

test("a search with no matches says so and can be cleared", async () => {
  renderTable(rows(5), undefined, undefined, undefined, "/things?q=zzz");
  expect(screen.getByText(/No things match “zzz”/)).toBeInTheDocument();
  await userEvent.setup().click(screen.getByRole("button", { name: "Clear search" }));
  expect(screen.getByTestId("row-count")).toHaveTextContent("1–5 of 5");
});

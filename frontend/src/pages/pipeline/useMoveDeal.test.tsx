import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, renderHook, screen, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, describe, expect, test, vi } from "vitest";
import { keys } from "@/api/queries";
import type { Deal, Stage } from "@/api/types";
import { ToastProvider } from "@/components/Toast";
import { applyMove, useMoveDeal } from "./useMoveDeal";

function deal(id: number, stage: Stage, position: number, extra: Partial<Deal> = {}): Deal {
  return {
    id,
    name: `Deal ${id}`,
    stage,
    position,
    value_cents: 100_000,
    probability: 10,
    expected_close_date: "2027-01-01",
    actual_close_date: null,
    close_date: "2027-01-01",
    is_late: false,
    ...extra,
  } as Deal;
}

const board = () => [deal(1, "proposal", 0), deal(2, "proposal", 1), deal(3, "proposal", 2), deal(4, "negotiation", 0)];
const column = (deals: Deal[], stage: Stage) =>
  deals
    .filter((d) => d.stage === stage)
    .sort((a, b) => a.position - b.position)
    .map((d) => d.id);

describe("applyMove", () => {
  test("within a column", () => {
    const after = applyMove(board(), 3, { stage: "proposal", before_id: 1 });
    expect(column(after, "proposal")).toEqual([3, 1, 2]);
    expect(column(applyMove(board(), 1, { stage: "proposal", before_id: null }), "proposal")).toEqual([2, 3, 1]);
  });
  test("to another column takes the usual probability", () => {
    const after = applyMove(board(), 2, { stage: "negotiation", before_id: 4 });
    expect(column(after, "negotiation")).toEqual([2, 4]);
    expect(column(after, "proposal")).toEqual([1, 3]);
    expect(after.find((d) => d.id === 2)?.probability).toBe(75);
  });
  test("to Won with the actual date", () => {
    const after = applyMove(board(), 1, { stage: "won", before_id: null, actual_close_date: "2026-12-20" });
    const won = after.find((d) => d.id === 1)!;
    expect([won.stage, won.probability, won.actual_close_date, won.close_date, won.is_late]).toEqual([
      "won",
      100,
      "2026-12-20",
      "2026-12-20",
      false,
    ]);
  });
});

function setup(fetchImpl: (url: string, init: RequestInit) => Promise<Response>) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false, staleTime: Infinity }, mutations: { retry: false } },
  });
  client.setQueryData(keys.deals, board());
  const calls: string[] = [];
  vi.stubGlobal(
    "fetch",
    vi.fn((url: string, init: RequestInit) => {
      if (init?.method === "POST") calls.push(`${url} ${init.body}`);
      return fetchImpl(url, init);
    }),
  );
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>
      <ToastProvider>{children}</ToastProvider>
    </QueryClientProvider>
  );
  return { client, calls, wrapper };
}

afterEach(() => vi.unstubAllGlobals());

const json = (body: unknown, status = 200) =>
  Promise.resolve(new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } }));

test("the cached list changes at once, before the server replies", async () => {
  let release!: () => void;
  const { client, wrapper } = setup((url) =>
    url === "/api/deals"
      ? json(board())
      : new Promise((resolve) => (release = () => resolve(new Response("{}", { status: 200 })))),
  );
  const { result } = renderHook(() => useMoveDeal(), { wrapper });
  act(() => result.current.mutate({ id: 2, move: { stage: "negotiation", before_id: null } }));
  await waitFor(() => expect(column(client.getQueryData<Deal[]>(keys.deals)!, "negotiation")).toEqual([4, 2]));
  release();
});

test("moves are sent one at a time, in order", async () => {
  const pending: (() => void)[] = [];
  const { calls, wrapper } = setup((url) =>
    url === "/api/deals"
      ? json(board())
      : new Promise((resolve) => pending.push(() => resolve(new Response("{}", { status: 200 })))),
  );
  const { result } = renderHook(() => useMoveDeal(), { wrapper });
  act(() => {
    result.current.mutate({ id: 1, move: { stage: "negotiation", before_id: null } });
    result.current.mutate({ id: 2, move: { stage: "negotiation", before_id: null } });
    result.current.mutate({ id: 3, move: { stage: "new", before_id: null } });
  });
  await waitFor(() => expect(calls).toHaveLength(1));
  expect(calls[0]).toContain("/api/deals/1/move");
  pending.shift()!();
  await waitFor(() => expect(calls).toHaveLength(2));
  expect(calls[1]).toContain("/api/deals/2/move");
  pending.shift()!();
  await waitFor(() => expect(calls).toHaveLength(3));
  expect(calls[2]).toContain("/api/deals/3/move");
  pending.shift()!();
});

test("a failure restores the list and shows the server's message", async () => {
  const { client, wrapper } = setup((url) =>
    url === "/api/deals"
      ? json(board())
      : json({ message: "That card isn't in the column any more. Refresh the page and try again.", fields: {} }, 422),
  );
  const { result } = renderHook(() => useMoveDeal(), { wrapper });
  act(() => result.current.mutate({ id: 2, move: { stage: "negotiation", before_id: null } }));
  await waitFor(() => expect(screen.getByTestId("toast")).toHaveTextContent("That card isn't in the column any more."));
  expect(column(client.getQueryData<Deal[]>(keys.deals)!, "proposal")).toEqual([1, 2, 3]);
  expect(column(client.getQueryData<Deal[]>(keys.deals)!, "negotiation")).toEqual([4]);
});

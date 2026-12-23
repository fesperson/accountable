import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, expect, test, vi } from "vitest";
import { keys } from "@/api/queries";
import type { Activity, Stages } from "@/api/types";
import { ActivityDialog } from "./ActivityDialog";
import { ToastProvider } from "./Toast";

const activity: Activity = {
  kind: "activity",
  id: 5,
  type: "call",
  description: "Talked through the rollout",
  occurred_at: "2026-12-18T14:30:27Z",
  follow_up_date: "2026-12-29",
  follow_up_done: false,
  follow_up_status: "upcoming",
  days_away: 7,
  contact: { id: 1, name: "Dana Whitfield" },
  deal: null,
  organization_name: "Harbor Lane Freight",
  created_at: "2026-12-18T14:30:27Z",
  updated_at: "2026-12-18T14:30:27Z",
};

function renderDialog(onOpenChange = vi.fn()) {
  const client = new QueryClient({
    defaultOptions: { queries: { staleTime: Infinity, retry: false }, mutations: { retry: false } },
  });
  client.setQueryData<Stages>(keys.stages, { today: "2026-12-22", stages: [] });
  const sent: { method: string; url: string; body: unknown }[] = [];
  vi.stubGlobal(
    "fetch",
    vi.fn((url: string, init: RequestInit) => {
      sent.push({ method: init.method ?? "GET", url, body: init.body ? JSON.parse(String(init.body)) : undefined });
      return Promise.resolve(
        new Response(JSON.stringify(activity), { status: 200, headers: { "Content-Type": "application/json" } }),
      );
    }),
  );
  render(
    <QueryClientProvider client={client}>
      <ToastProvider>
        <ActivityDialog open onOpenChange={onOpenChange} owner={{ contact_id: 1 }} activity={activity} />
      </ToastProvider>
    </QueryClientProvider>,
  );
  return { user: userEvent.setup(), sent, onOpenChange };
}

afterEach(() => vi.unstubAllGlobals());

test("editing sends only the fields that changed", async () => {
  const { user, sent } = renderDialog();
  const description = screen.getByLabelText(/^Description/);
  await user.clear(description);
  await user.type(description, "Agreed the rollout dates");
  await user.click(screen.getByRole("button", { name: "Save" }));
  await waitFor(() => expect(sent.filter((s) => s.method === "PATCH")).toHaveLength(1));
  const patch = sent.find((s) => s.method === "PATCH")!;
  expect(patch.url).toBe("/api/activities/5");
  expect(patch.body).toEqual({ description: "Agreed the rollout dates" });
});

test("saving with nothing changed sends nothing and closes", async () => {
  const { user, sent, onOpenChange } = renderDialog();
  await user.click(screen.getByRole("button", { name: "Save" }));
  await waitFor(() => expect(onOpenChange).toHaveBeenCalledWith(false));
  expect(sent.filter((s) => s.method !== "GET")).toEqual([]);
});

test("clearing the follow-up date sends it as empty", async () => {
  const { user, sent } = renderDialog();
  await user.clear(screen.getByLabelText(/^Follow-up date/));
  await user.click(screen.getByRole("button", { name: "Save" }));
  await waitFor(() => expect(sent.find((s) => s.method === "PATCH")?.body).toEqual({ follow_up_date: null }));
});

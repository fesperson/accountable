// Shared by the tests of the deals, pipeline and dashboard screens: a stand-in for the backend, records to show,
// and a way to open a screen at an address with everything the app puts around it.
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ReactNode } from "react";
import { MemoryRouter, Route, Routes, useLocation } from "react-router";
import { vi } from "vitest";
import { keys } from "@/api/queries";
import type { Contact, Deal, DealDetail, Organization, Stages } from "@/api/types";
import { ToastProvider } from "@/components/Toast";

export const TODAY = "2026-12-22";

export const stages: Stages = {
  today: TODAY,
  stages: [
    { id: "new", name: "New", probability: 10, open: true },
    { id: "qualified", name: "Qualified", probability: 25, open: true },
    { id: "proposal", name: "Proposal", probability: 50, open: true },
    { id: "negotiation", name: "Negotiation", probability: 75, open: true },
    { id: "won", name: "Won", probability: 100, open: false },
    { id: "lost", name: "Lost", probability: 0, open: false },
  ],
};

export function makeOrganization(extra: Partial<Organization> = {}): Organization {
  return {
    id: 1,
    name: "Harbor Lane Freight",
    website: null,
    industry: "Logistics",
    notes: null,
    contact_count: 1,
    deal_count: 1,
    open_deal_count: 1,
    created_at: "2026-01-01T00:00:00Z",
    updated_at: "2026-01-01T00:00:00Z",
    ...extra,
  };
}

export function makeContact(extra: Partial<Contact> = {}): Contact {
  return {
    id: 11,
    name: "Dana Whitfield",
    email: "dana@harborlane.example",
    phone: null,
    job_title: "Fleet manager",
    organization_id: 1,
    organization_name: "Harbor Lane Freight",
    status: "qualified",
    deal_count: 1,
    activity_count: 0,
    created_at: "2026-01-01T00:00:00Z",
    updated_at: "2026-01-01T00:00:00Z",
    ...extra,
  };
}

export function makeDeal(extra: Partial<Deal> = {}): Deal {
  return {
    id: 7,
    name: "Fleet tracking rollout",
    organization_id: 1,
    organization_name: "Harbor Lane Freight",
    main_contact_id: null,
    main_contact_name: null,
    stage: "proposal",
    position: 0,
    value_cents: 6_400_000,
    probability: 60,
    expected_close_date: "2027-02-26",
    actual_close_date: null,
    close_date: "2027-02-26",
    is_late: false,
    activity_count: 0,
    created_at: "2026-01-01T00:00:00Z",
    updated_at: "2026-01-01T00:00:00Z",
    ...extra,
  };
}

export function makeDealDetail(extra: Partial<DealDetail> = {}): DealDetail {
  return { ...makeDeal(), organization: makeOrganization(), main_contact: null, ...extra };
}

export interface Sent {
  method: string;
  path: string;
  body: unknown;
}

/** A reply other than 200 with JSON, such as `refusal(422, "Check the form.", { name: "Enter a name." })`. */
export function refusal(status: number, message: string, fields: Record<string, string> = {}) {
  return () => Response.json({ message, fields }, { status });
}
/** The server can't be reached. */
export const offline = () => {
  throw new TypeError("Failed to fetch");
};
/** A reply that never comes, for looking at a screen while it loads or saves. */
export const never = () => new Promise<Response>(() => {});

/**
 * Stands in for the backend. Each route is "METHOD /path" with the JSON to reply with, or a function called on each
 * request. Returns the changes the app sent, in order. Call `vi.unstubAllGlobals()` after each test.
 */
export function serve(routes: Record<string, unknown>): Sent[] {
  const all: Record<string, unknown> = { "GET /stages": stages, "GET /contacts": [], ...routes };
  const sent: Sent[] = [];
  vi.stubGlobal("fetch", async (url: string, init: RequestInit = {}) => {
    const method = init.method ?? "GET";
    const path = url.replace(/^\/api/, "");
    if (method !== "GET") sent.push({ method, path, body: init.body ? JSON.parse(String(init.body)) : undefined });
    const route = `${method} ${path}`;
    if (!(route in all))
      return Response.json({ message: `The test has no reply for ${route}`, fields: {} }, { status: 404 });
    const reply = all[route];
    const result: unknown = typeof reply === "function" ? await reply() : reply;
    if (result instanceof Response) return result;
    return method === "DELETE" ? new Response(null, { status: 204 }) : Response.json(result);
  });
  return sent;
}

function Address() {
  const { pathname, search } = useLocation();
  return <div data-testid="address">{pathname + search}</div>;
}

/** Shows `element` at `path`, opened at `at`. Any other address shows only itself, so a test can see where a link led. */
export function open(
  element: ReactNode,
  { path = "/", at = path, stagesLoaded = true }: { path?: string; at?: string; stagesLoaded?: boolean } = {},
) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  // Loaded already, as it usually is by the time someone opens a form
  if (stagesLoaded) client.setQueryData(keys.stages, stages);
  render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={[at]}>
        <ToastProvider>
          <Routes>
            <Route path={path} element={element} />
            <Route path="*" element={null} />
          </Routes>
          <Address />
        </ToastProvider>
      </MemoryRouter>
    </QueryClientProvider>,
  );
  return userEvent.setup();
}

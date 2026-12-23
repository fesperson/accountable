// Shared by the tests of the contact and organization pages: records, a pretend server and a way to open an address.
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ReactNode } from "react";
import { MemoryRouter, Route, Routes } from "react-router";
import { vi } from "vitest";
import type { Activity, Contact, ContactDetail, Deal, Organization, OrganizationDetail } from "@/api/types";
import { ToastProvider } from "@/components/Toast";
import { ContactPage } from "@/pages/contacts/ContactPage";
import { ContactsPage } from "@/pages/contacts/ContactsPage";
import { OrganizationPage } from "@/pages/organizations/OrganizationPage";
import { OrganizationsPage } from "@/pages/organizations/OrganizationsPage";

const stamps = { created_at: "2026-12-01T09:00:00Z", updated_at: "2026-12-01T09:00:00Z" };

export function organization(extra: Partial<Organization> = {}): Organization {
  return {
    id: 1,
    name: "Harbor Lane Freight",
    website: "https://harborlane.example/",
    industry: "Logistics",
    notes: null,
    contact_count: 1,
    deal_count: 2,
    open_deal_count: 1,
    ...stamps,
    ...extra,
  };
}

export function contact(extra: Partial<Contact> = {}): Contact {
  return {
    id: 5,
    name: "Dana Whitfield",
    email: "dana@harborlane.example",
    phone: "555-0100",
    job_title: "Operations lead",
    organization_id: 1,
    organization_name: "Harbor Lane Freight",
    status: "qualified",
    deal_count: 1,
    activity_count: 3,
    ...stamps,
    ...extra,
  };
}

export function deal(extra: Partial<Deal> = {}): Deal {
  return {
    id: 7,
    name: "Fleet tracking rollout",
    organization_id: 1,
    organization_name: "Harbor Lane Freight",
    main_contact_id: 5,
    main_contact_name: "Dana Whitfield",
    stage: "proposal",
    position: 1,
    value_cents: 4_800_000,
    probability: 50,
    expected_close_date: "2026-12-10",
    actual_close_date: null,
    close_date: "2026-12-10",
    is_late: true,
    activity_count: 0,
    ...stamps,
    ...extra,
  };
}

export function organizationDetail(extra: Partial<OrganizationDetail> = {}): OrganizationDetail {
  return { ...organization(), contacts: [contact()], deals: [deal()], ...extra };
}

export function contactDetail(extra: Partial<ContactDetail> = {}): ContactDetail {
  return { ...contact(), organization: organization(), deals: [deal()], ...extra };
}

export function activity(extra: Partial<Activity> = {}): Activity {
  return {
    kind: "activity",
    id: 11,
    type: "call",
    description: "Agreed the start date",
    occurred_at: "2026-12-21T10:00:00Z",
    follow_up_date: "2026-12-24",
    follow_up_done: false,
    follow_up_status: "upcoming",
    days_away: 2,
    contact: { id: 5, name: "Dana Whitfield" },
    deal: null,
    organization_name: "Harbor Lane Freight",
    ...stamps,
    ...extra,
  };
}

/** A refusal in the backend's shape, or "offline" for a server that can't be reached. */
export class Refusal {
  readonly status: number;
  readonly message: string;
  readonly fields: Record<string, string>;
  constructor(status: number, message: string, fields: Record<string, string> = {}) {
    this.status = status;
    this.message = message;
    this.fields = fields;
  }
}

export type Replies = Record<string, unknown>;
interface Sent {
  method: string;
  path: string;
  body: unknown;
}

function respond(reply: unknown): Promise<Response> {
  if (reply === "offline") return Promise.reject(new TypeError("Failed to fetch"));
  if (reply === "never") return new Promise(() => {});
  if (reply === null) return Promise.resolve(new Response(null, { status: 204 }));
  const refused = reply instanceof Refusal;
  const body = refused ? { message: reply.message, fields: reply.fields } : reply;
  return Promise.resolve(Response.json(body, { status: refused ? reply.status : 200 }));
}

/**
 * A pretend server. `replies` maps "GET /contacts" to its reply: data, null for 204, a Refusal, "offline" or
 * "never". A test can change `replies` while it runs. Returns the changes the page sent, in order.
 */
export function pretendServer(replies: Replies) {
  const all: Replies = Object.assign(replies, {
    "GET /stages": { today: "2026-12-22", stages: [] },
    ...replies,
  });
  const sent: Sent[] = [];
  vi.stubGlobal("fetch", (url: string, init: RequestInit) => {
    const method = init.method ?? "GET";
    const path = url.replace(/^\/api/, "");
    if (method !== "GET") sent.push({ method, path, body: init.body ? JSON.parse(String(init.body)) : undefined });
    const name = `${method} ${path}`;
    return respond(name in all ? all[name] : new Refusal(404, "Not found."));
  });
  return sent;
}

/** Renders something with everything the pages need around it. */
export function renderWithApp(ui: ReactNode, address = "/") {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <QueryClientProvider client={client}>
      <ToastProvider>
        <MemoryRouter initialEntries={[address]}>{ui}</MemoryRouter>
      </ToastProvider>
    </QueryClientProvider>,
  );
  return userEvent.setup();
}

/** Opens an address of the contact or organization pages, with a pretend server behind them. */
export function openPage(address: string, replies: Replies) {
  const sent = pretendServer(replies);
  const user = renderWithApp(
    <Routes>
      <Route path="/organizations" element={<OrganizationsPage />} />
      <Route path="/organizations/:id" element={<OrganizationPage />} />
      <Route path="/contacts" element={<ContactsPage />} />
      <Route path="/contacts/:id" element={<ContactPage />} />
    </Routes>,
    address,
  );
  return { user, sent, replies };
}

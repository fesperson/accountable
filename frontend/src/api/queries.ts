// TanStack Query hooks. Every change refreshes what it affects: lists, records, timelines and the dashboard.
import { useMutation, useQuery, useQueryClient, type QueryClient } from "@tanstack/react-query";
import { api } from "./client";
import type {
  ActivityInput,
  Activity,
  Contact,
  ContactDetail,
  ContactInput,
  Dashboard,
  Deal,
  DealDetail,
  DealInput,
  MoveInput,
  Organization,
  OrganizationDetail,
  OrganizationInput,
  Stages,
  TimelineEntry,
} from "./types";

export const keys = {
  stages: ["stages"] as const,
  dashboard: ["dashboard"] as const,
  organizations: ["organizations"] as const,
  organization: (id: number) => ["organization", id] as const,
  contacts: ["contacts"] as const,
  contact: (id: number) => ["contact", id] as const,
  deals: ["deals"] as const,
  deal: (id: number) => ["deal", id] as const,
  timeline: (kind: "contact" | "deal", id: number) => ["timeline", kind, id] as const,
};

export function useStages() {
  return useQuery({ queryKey: keys.stages, queryFn: () => api<Stages>("/stages"), staleTime: 60_000 });
}

export function useDashboard() {
  // D7: every figure matches the data whenever the dashboard is opened or returned to
  return useQuery({
    queryKey: keys.dashboard,
    queryFn: () => api<Dashboard>("/dashboard"),
    refetchOnMount: "always",
    staleTime: 0,
  });
}

export function useOrganizations() {
  return useQuery({ queryKey: keys.organizations, queryFn: () => api<Organization[]>("/organizations") });
}

export function useOrganization(id: number) {
  return useQuery({ queryKey: keys.organization(id), queryFn: () => api<OrganizationDetail>(`/organizations/${id}`) });
}

export function useContacts() {
  return useQuery({ queryKey: keys.contacts, queryFn: () => api<Contact[]>("/contacts") });
}

export function useContact(id: number) {
  return useQuery({ queryKey: keys.contact(id), queryFn: () => api<ContactDetail>(`/contacts/${id}`) });
}

export function useDeals() {
  return useQuery({ queryKey: keys.deals, queryFn: () => api<Deal[]>("/deals") });
}

export function useDeal(id: number) {
  return useQuery({ queryKey: keys.deal(id), queryFn: () => api<DealDetail>(`/deals/${id}`) });
}

export function useTimeline(kind: "contact" | "deal", id: number) {
  return useQuery({
    queryKey: keys.timeline(kind, id),
    queryFn: () => api<TimelineEntry[]>(`/${kind}s/${id}/timeline`),
  });
}

/**
 * After a change, refresh everything that's shown. Records are small, so this stays simple and always right.
 * A deleted record's own queries are left out, so its page doesn't ask for it again before it closes.
 */
export function refreshAll(client: QueryClient, except: readonly (readonly unknown[])[] = []) {
  const skip = new Set(except.map((key) => JSON.stringify(key)));
  return client.invalidateQueries({
    predicate: (query) => query.queryKey[0] !== "stages" && !skip.has(JSON.stringify(query.queryKey)),
  });
}

function useChange<Vars, Result>(fn: (vars: Vars) => Promise<Result>, gone?: (vars: Vars) => (readonly unknown[])[]) {
  const client = useQueryClient();
  return useMutation({ mutationFn: fn, onSuccess: (_data, vars) => refreshAll(client, gone ? gone(vars) : []) });
}

export const useAddOrganization = () =>
  useChange((body: OrganizationInput) => api<OrganizationDetail>("/organizations", "POST", body));
export const useChangeOrganization = () =>
  useChange(({ id, body }: { id: number; body: OrganizationInput }) =>
    api<OrganizationDetail>(`/organizations/${id}`, "PATCH", body),
  );
export const useDeleteOrganization = () =>
  useChange(
    (id: number) => api<void>(`/organizations/${id}`, "DELETE"),
    (id) => [keys.organization(id)],
  );

export const useAddContact = () => useChange((body: ContactInput) => api<ContactDetail>("/contacts", "POST", body));
export const useChangeContact = () =>
  useChange(({ id, body }: { id: number; body: ContactInput }) => api<ContactDetail>(`/contacts/${id}`, "PATCH", body));
export const useDeleteContact = () =>
  useChange(
    (id: number) => api<void>(`/contacts/${id}`, "DELETE"),
    (id) => [keys.contact(id), keys.timeline("contact", id)],
  );

export const useAddDeal = () => useChange((body: DealInput) => api<DealDetail>("/deals", "POST", body));
export const useChangeDeal = () =>
  useChange(({ id, body }: { id: number; body: DealInput }) => api<DealDetail>(`/deals/${id}`, "PATCH", body));
export const useDeleteDeal = () =>
  useChange(
    (id: number) => api<void>(`/deals/${id}`, "DELETE"),
    (id) => [keys.deal(id), keys.timeline("deal", id)],
  );

export const useLogActivity = () => useChange((body: ActivityInput) => api<Activity>("/activities", "POST", body));
export const useChangeActivity = () =>
  useChange(({ id, body }: { id: number; body: ActivityInput }) => api<Activity>(`/activities/${id}`, "PATCH", body));
export const useDeleteActivity = () => useChange((id: number) => api<void>(`/activities/${id}`, "DELETE"));

export function moveDeal(id: number, body: MoveInput) {
  return api<DealDetail>(`/deals/${id}/move`, "POST", body);
}

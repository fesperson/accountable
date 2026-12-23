import type { Contact, Deal, Organization } from "@/api/types";
import { plural } from "@/lib/format";

export function organizationDeleteText(org: Organization): string {
  if (!org.contact_count && !org.deal_count) return "It has no contacts or deals. This can't be undone.";
  const parts = [
    org.contact_count ? plural(org.contact_count, "contact") : null,
    org.deal_count ? plural(org.deal_count, "deal") : null,
  ].filter(Boolean);
  return `Its ${parts.join(" and ")} will be kept, without an organization.`;
}

export function contactDeleteText(contact: Contact): string {
  const activities = contact.activity_count
    ? `Their ${plural(contact.activity_count, "activity", "activities")} will be deleted too.`
    : "They have no activities to delete.";
  const deals = contact.deal_count
    ? ` Their ${plural(contact.deal_count, "deal")} will be kept, without a main contact.`
    : "";
  return `${activities}${deals} This can't be undone.`;
}

export function dealDeleteText(deal: Deal): string {
  const activities = deal.activity_count
    ? `Its ${plural(deal.activity_count, "activity", "activities")} and its stage history`
    : "Its stage history";
  return `${activities} will be deleted too.${deal.stage === "won" ? " Its revenue will no longer count on the dashboard." : ""} This can't be undone.`;
}

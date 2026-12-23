import type { ContactStatus, Stage } from "@/api/types";

export const STAGES: Stage[] = ["new", "qualified", "proposal", "negotiation", "won", "lost"];
export const OPEN_STAGES: Stage[] = ["new", "qualified", "proposal", "negotiation"];

export const STAGE_NAMES: Record<Stage, string> = {
  new: "New",
  qualified: "Qualified",
  proposal: "Proposal",
  negotiation: "Negotiation",
  won: "Won",
  lost: "Lost",
};

export const USUAL_PROBABILITY: Record<Stage, number> = {
  new: 10,
  qualified: 25,
  proposal: 50,
  negotiation: 75,
  won: 100,
  lost: 0,
};

/** Colors are CSS variables from index.css. `fill` is for areas and bars, `head` for a column heading and `onHead` for its text. */
export const STAGE_STYLE: Record<Stage, { fill: string; head: string; onHead: string }> = {
  new: { fill: "var(--color-stage-new)", head: "var(--color-stage-new)", onHead: "var(--color-midnight)" },
  qualified: {
    fill: "var(--color-stage-qualified)",
    head: "var(--color-stage-qualified)",
    onHead: "var(--color-midnight)",
  },
  proposal: {
    fill: "var(--color-stage-proposal)",
    head: "var(--color-stage-proposal)",
    onHead: "var(--color-midnight)",
  },
  negotiation: {
    fill: "var(--color-stage-negotiation)",
    head: "var(--color-stage-negotiation-head)",
    onHead: "var(--color-white)",
  },
  won: { fill: "var(--color-stage-won)", head: "var(--color-stage-won)", onHead: "var(--color-stage-won-text)" },
  lost: { fill: "var(--color-stage-lost)", head: "var(--color-stage-lost)", onHead: "var(--color-white)" },
};

export function isOpen(stage: Stage): boolean {
  return OPEN_STAGES.includes(stage);
}

export const STATUS_NAMES: Record<ContactStatus, string> = {
  lead: "Lead",
  qualified: "Qualified",
  customer: "Customer",
};
export const STATUSES: ContactStatus[] = ["lead", "qualified", "customer"];

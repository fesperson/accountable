// The shapes the backend returns (backend/app/schemas.py).

export type Stage = "new" | "qualified" | "proposal" | "negotiation" | "won" | "lost";
export type ContactStatus = "lead" | "qualified" | "customer";
export type ActivityType = "note" | "call" | "email";
export type FollowUpStatus = "overdue" | "today" | "upcoming";

export interface Ref {
  id: number;
  name: string;
}

export interface Organization {
  id: number;
  name: string;
  website: string | null;
  industry: string | null;
  notes: string | null;
  contact_count: number;
  deal_count: number;
  open_deal_count: number;
  created_at: string;
  updated_at: string;
}

export interface Contact {
  id: number;
  name: string;
  email: string | null;
  phone: string | null;
  job_title: string | null;
  organization_id: number | null;
  organization_name: string | null;
  status: ContactStatus;
  deal_count: number;
  activity_count: number;
  created_at: string;
  updated_at: string;
}

export interface Deal {
  id: number;
  name: string;
  organization_id: number | null;
  organization_name: string | null;
  main_contact_id: number | null;
  main_contact_name: string | null;
  stage: Stage;
  position: number;
  value_cents: number;
  probability: number;
  expected_close_date: string;
  actual_close_date: string | null;
  close_date: string;
  is_late: boolean;
  activity_count: number;
  created_at: string;
  updated_at: string;
}

export interface OrganizationDetail extends Organization {
  contacts: Contact[];
  deals: Deal[];
}

export interface ContactDetail extends Contact {
  organization: Organization | null;
  deals: Deal[];
}

export interface DealDetail extends Deal {
  organization: Organization | null;
  main_contact: Contact | null;
}

export interface Activity {
  kind: "activity";
  id: number;
  type: ActivityType;
  description: string;
  occurred_at: string;
  follow_up_date: string | null;
  follow_up_done: boolean;
  follow_up_status: FollowUpStatus | null;
  days_away: number | null;
  contact: Ref | null;
  deal: Ref | null;
  organization_name: string | null;
  created_at: string;
  updated_at: string;
}

export interface StageChange {
  kind: "stage_change";
  id: number;
  from_stage: Stage;
  to_stage: Stage;
  text: string;
  changed_at: string;
  deal: Ref;
}

export type TimelineEntry = Activity | StageChange;

export interface StageInfo {
  id: Stage;
  name: string;
  probability: number;
  open: boolean;
}

export interface Stages {
  stages: StageInfo[];
  today: string;
}

export interface MonthFigure {
  month: string;
  label: string;
  revenue_cents: number;
  count: number;
}

export interface StageFigure {
  stage: Stage;
  name: string;
  count: number;
  value_cents: number;
  expected_cents: number;
}

export interface FunnelFigure {
  stage: Stage;
  name: string;
  count: number;
  value_cents: number;
}

export interface RecentEntry {
  kind: "activity" | "stage_change";
  id: number;
  type: ActivityType | "stage";
  text: string;
  at: string;
  contact: Ref | null;
  deal: Ref | null;
}

export interface Dashboard {
  today: string;
  open_pipeline_cents: number;
  open_count: number;
  late_count: number;
  expected_revenue_cents: number;
  won_this_month_cents: number;
  won_this_month_count: number;
  won_last_month_cents: number;
  last_month_label: string;
  won_last_12_months_cents: number;
  follow_ups_overdue: number;
  follow_ups_due_today: number;
  months: MonthFigure[];
  stages: StageFigure[];
  funnel: FunnelFigure[];
  recent: RecentEntry[];
  follow_ups: Activity[];
  record_count: number;
}

// Requests

export interface OrganizationInput {
  name?: string;
  website?: string | null;
  industry?: string | null;
  notes?: string | null;
}

export interface ContactInput {
  name?: string;
  email?: string | null;
  phone?: string | null;
  job_title?: string | null;
  organization_id?: number;
  status?: ContactStatus;
}

export interface DealInput {
  name?: string;
  organization_id?: number;
  main_contact_id?: number | null;
  stage?: Stage;
  value_cents?: number;
  probability?: number;
  expected_close_date?: string;
  actual_close_date?: string | null;
}

export interface ActivityInput {
  contact_id?: number;
  deal_id?: number;
  type?: ActivityType;
  description?: string;
  occurred_at?: string;
  follow_up_date?: string | null;
  follow_up_done?: boolean;
}

export interface MoveInput {
  stage: Stage;
  before_id: number | null;
  actual_close_date?: string | null;
}

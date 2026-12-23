// What the deal form holds, how it starts, and what it sends to the API.
import type { Deal, DealInput, Stage } from "@/api/types";
import { moneyInput } from "@/lib/format";
import { isOpen, USUAL_PROBABILITY } from "@/lib/stages";

/** The form's values as typed: numbers, money and dates are still text. */
export interface DealValues {
  name: string;
  organization_id: number | null;
  main_contact_id: number | null;
  stage: Stage;
  value: string;
  probability: string;
  expected_close_date: string;
  actual_close_date: string;
}

export const DEAL_FIELDS = [
  "name",
  "organization_id",
  "main_contact_id",
  "stage",
  "value",
  "probability",
  "expected_close_date",
  "actual_close_date",
] as const;

export function initialValues(
  deal: Deal | undefined,
  stage: Stage,
  organizationId: number | null,
  contactId: number | null,
  today: string,
): DealValues {
  if (deal) {
    return {
      name: deal.name,
      organization_id: deal.organization_id,
      main_contact_id: deal.main_contact_id,
      stage: deal.stage,
      value: moneyInput(deal.value_cents),
      probability: String(deal.probability),
      expected_close_date: deal.expected_close_date,
      actual_close_date: deal.actual_close_date ?? "",
    };
  }
  return {
    name: "",
    organization_id: organizationId,
    main_contact_id: contactId,
    stage,
    value: "",
    probability: String(USUAL_PROBABILITY[stage]),
    expected_close_date: "",
    actual_close_date: isOpen(stage) ? "" : today,
  };
}

/** The probability as a number, or undefined when the box is empty. */
function typedProbability(values: DealValues): number | undefined {
  return values.probability.trim() === "" ? undefined : Number(values.probability);
}

/** Everything a new deal needs. An open deal has an expected close date, a closed one its actual date (L9). */
export function newDealBody(values: DealValues, valueCents: number): DealInput {
  const dates = isOpen(values.stage)
    ? { probability: typedProbability(values), expected_close_date: values.expected_close_date || undefined }
    : { actual_close_date: values.actual_close_date || null };
  return {
    name: values.name,
    organization_id: values.organization_id ?? undefined,
    main_contact_id: values.main_contact_id,
    stage: values.stage,
    value_cents: valueCents,
    ...dates,
  };
}

/** Only the fields that changed, so two tabs editing the same deal don't undo each other's other changes (spec section 5). */
export function changedDealBody(deal: Deal, values: DealValues, valueCents: number): DealInput {
  const body: DealInput = {};
  if (values.name !== deal.name) body.name = values.name;
  if (values.organization_id !== deal.organization_id && values.organization_id !== null)
    body.organization_id = values.organization_id;
  if (values.main_contact_id !== deal.main_contact_id) body.main_contact_id = values.main_contact_id;
  if (values.stage !== deal.stage) body.stage = values.stage;
  if (valueCents !== deal.value_cents) body.value_cents = valueCents;
  if (values.expected_close_date !== deal.expected_close_date) body.expected_close_date = values.expected_close_date;
  return { ...body, ...changedByStage(deal, values) };
}

/** The probability of an open deal, or the actual close date of a closed one. Both also go with a change of stage. */
function changedByStage(deal: Deal, values: DealValues): DealInput {
  const stageChanged = values.stage !== deal.stage;
  if (isOpen(values.stage)) {
    const probability = typedProbability(values);
    const send = probability !== undefined && (stageChanged || probability !== deal.probability);
    return send ? { probability } : {};
  }
  const send = stageChanged || values.actual_close_date !== (deal.actual_close_date ?? "");
  return send ? { actual_close_date: values.actual_close_date || null } : {};
}

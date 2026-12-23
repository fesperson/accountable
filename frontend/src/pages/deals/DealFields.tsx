// The deal form's rows. Each takes the form from DealDialog and shows its own fields and their messages.
import { useMemo } from "react";
import { Controller, useWatch, type UseFormReturn } from "react-hook-form";
import { useContacts, useOrganizations } from "@/api/queries";
import type { Deal, Stage } from "@/api/types";
import { RecordPicker } from "@/components/RecordPicker";
import { Field, described } from "@/components/ui/field";
import { Input, Select } from "@/components/ui/input";
import { isOpen, STAGE_NAMES, STAGES, USUAL_PROBABILITY } from "@/lib/stages";
import type { DealValues } from "./dealForm";

type DealForm = UseFormReturn<DealValues>;

/** The organization and the main contact, with the chosen organization's own contacts first. */
export function PeopleFields({ form, deal }: { form: DealForm; deal?: Deal }) {
  const { control, formState } = form;
  const errors = formState.errors;
  const organizations = useOrganizations();
  const contacts = useContacts();
  const chosenOrg = useWatch({ control, name: "organization_id" });
  const orgName = organizations.data?.find((o) => o.id === chosenOrg)?.name;
  // Only a deal whose organization was deleted can be without one
  const orgRequired = deal?.organization_id !== null;

  const orgOptions = useMemo(
    () => (organizations.data ?? []).map((o) => ({ id: o.id, name: o.name, detail: o.industry })),
    [organizations.data],
  );
  const contactOptions = useMemo(
    () =>
      (contacts.data ?? []).map((c) => ({
        id: c.id,
        name: c.name,
        detail: c.organization_name,
        first: chosenOrg !== null && c.organization_id === chosenOrg,
      })),
    [contacts.data, chosenOrg],
  );

  return (
    <div className="grid grid-cols-2 gap-4">
      <Field id="deal-organization" label="Organization" required={orgRequired} error={errors.organization_id?.message}>
        <Controller
          control={control}
          name="organization_id"
          render={({ field }) => (
            <RecordPicker
              id="deal-organization"
              value={field.value}
              onChange={(id) => field.onChange(id)}
              options={orgOptions}
              placeholder={orgRequired ? "Choose an organization" : "No organization"}
              noun="organization"
              invalid={Boolean(errors.organization_id)}
              describedBy={errors.organization_id ? "deal-organization-error" : undefined}
            />
          )}
        />
      </Field>
      <Field id="deal-contact" label="Main contact" error={errors.main_contact_id?.message}>
        <Controller
          control={control}
          name="main_contact_id"
          render={({ field }) => (
            <RecordPicker
              id="deal-contact"
              value={field.value}
              onChange={(id) => field.onChange(id)}
              options={contactOptions}
              placeholder="No main contact"
              noun="contact"
              firstGroup={orgName ? `At ${orgName}` : undefined}
              otherGroup="Other organizations"
              allowNone
            />
          )}
        />
      </Field>
    </div>
  );
}

/** The stage, value and probability. A closed deal's probability is fixed, so its box is only for reading. */
export function StageFields({
  form,
  stage,
  onPickStage,
}: {
  form: DealForm;
  stage: Stage;
  onPickStage: (stage: Stage) => void;
}) {
  const { register, formState } = form;
  const errors = formState.errors;
  const closed = !isOpen(stage);

  return (
    <div className="grid grid-cols-3 gap-4">
      <Field id="deal-stage" label="Stage" required error={errors.stage?.message}>
        <Select
          {...described("deal-stage", errors.stage?.message)}
          value={stage}
          onChange={(e) => onPickStage(e.target.value as Stage)}
        >
          {STAGES.map((s) => (
            <option key={s} value={s}>
              {STAGE_NAMES[s]}
            </option>
          ))}
        </Select>
      </Field>
      <Field id="deal-value" label="Value (USD)" required error={errors.value?.message}>
        <Input
          {...described("deal-value", errors.value?.message)}
          {...register("value")}
          inputMode="decimal"
          placeholder="48,000"
          className="num"
        />
      </Field>
      <Field
        id="deal-probability"
        label="Probability (%)"
        error={errors.probability?.message}
        hint={closed ? `Always ${USUAL_PROBABILITY[stage]}% when ${STAGE_NAMES[stage]}` : undefined}
      >
        {closed ? (
          // Its own key, so React makes a new input and doesn't turn the form's uncontrolled one into a controlled one
          <Input
            key="fixed"
            {...described("deal-probability", undefined, true)}
            value={String(USUAL_PROBABILITY[stage])}
            disabled
            readOnly
            className="num"
          />
        ) : (
          <Input
            key="editable"
            {...described("deal-probability", errors.probability?.message)}
            {...register("probability")}
            type="number"
            min={0}
            max={100}
            step={1}
            className="num"
          />
        )}
      </Field>
    </div>
  );
}

/** The expected close date, the actual one, or both when editing a closed deal. */
export function CloseDateFields({
  form,
  showExpected,
  showActual,
  today,
}: {
  form: DealForm;
  showExpected: boolean;
  showActual: boolean;
  today: string;
}) {
  const { register, formState } = form;
  const errors = formState.errors;
  return (
    <div className="grid grid-cols-2 gap-4">
      {showExpected ? (
        <Field id="deal-expected" label="Expected close date" required error={errors.expected_close_date?.message}>
          <Input
            {...described("deal-expected", errors.expected_close_date?.message)}
            {...register("expected_close_date")}
            type="date"
          />
        </Field>
      ) : null}
      {showActual ? (
        <Field id="deal-actual" label="Actual close date" required error={errors.actual_close_date?.message}>
          <Input
            {...described("deal-actual", errors.actual_close_date?.message)}
            {...register("actual_close_date")}
            type="date"
            max={today}
          />
        </Field>
      ) : null}
    </div>
  );
}

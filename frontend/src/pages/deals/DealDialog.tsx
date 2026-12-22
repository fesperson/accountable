import { useEffect, useMemo, useState } from "react";
import { Controller, useForm } from "react-hook-form";
import { Link } from "react-router";
import { useAddDeal, useChangeDeal, useContacts, useOrganizations, useStages } from "@/api/queries";
import type { Deal, DealInput, Stage } from "@/api/types";
import { CloseDateDialog } from "@/components/CloseDateDialog";
import { RecordDialog, showServerErrors } from "@/components/RecordDialog";
import { RecordPicker } from "@/components/RecordPicker";
import { useToast } from "@/components/Toast";
import { DialogFrame } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Field, described } from "@/components/ui/field";
import { Input, Select } from "@/components/ui/input";
import { localDate, moneyInput, parseMoney } from "@/lib/format";
import { isOpen, STAGE_NAMES, STAGES, USUAL_PROBABILITY } from "@/lib/stages";

interface Values {
  name: string;
  organization_id: number | null;
  main_contact_id: number | null;
  stage: Stage;
  value: string;
  probability: string;
  expected_close_date: string;
  actual_close_date: string;
}

const FIELDS = ["name", "organization_id", "main_contact_id", "stage", "value", "probability", "expected_close_date", "actual_close_date"] as const;

function initialValues(deal: Deal | undefined, stage: Stage, organizationId: number | null, today: string): Values {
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
    main_contact_id: null,
    stage,
    value: "",
    probability: String(USUAL_PROBABILITY[stage]),
    expected_close_date: "",
    actual_close_date: isOpen(stage) ? "" : today,
  };
}

/**
 * Adding and editing a deal, shared by the Deals table, the deal's page and the pipeline's columns.
 * Choosing a stage fills in its usual probability (L6). Choosing Won or Lost while editing asks for the
 * actual close date, and cancelling returns to the form with the previous stage (L7, L8). A new deal
 * added as Won or Lost has the date in the form itself (L9).
 */
export function DealDialog({
  open,
  onOpenChange,
  deal,
  stage = "new",
  organizationId = null,
  contactId = null,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  deal?: Deal;
  stage?: Stage;
  organizationId?: number | null;
  contactId?: number | null;
}) {
  const organizations = useOrganizations();
  const contacts = useContacts();
  const stages = useStages();
  const today = stages.data?.today ?? localDate(new Date());
  const add = useAddDeal();
  const change = useChangeDeal();
  const toast = useToast();
  const [formError, setFormError] = useState<string | null>(null);
  const [asking, setAsking] = useState<Stage | null>(null);

  const form = useForm<Values>({ defaultValues: initialValues(deal, stage, organizationId, today) });
  const { register, handleSubmit, control, setValue, watch, reset, setError, clearErrors, formState } = form;
  const errors = formState.errors;

  useEffect(() => {
    if (open) {
      const values = initialValues(deal, stage, organizationId, today);
      if (!deal && contactId) values.main_contact_id = contactId;
      reset(values);
      setFormError(null);
    }
  }, [open, deal, stage, organizationId, contactId, today, reset]);

  const chosenStage = watch("stage");
  const chosenOrg = watch("organization_id");
  const closed = !isOpen(chosenStage);
  const orgName = organizations.data?.find((o) => o.id === chosenOrg)?.name;

  const orgOptions = useMemo(() => (organizations.data ?? []).map((o) => ({ id: o.id, name: o.name, detail: o.industry })), [organizations.data]);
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

  const pickStage = (next: Stage) => {
    const previous = chosenStage;
    if (next === previous) return;
    clearErrors(["stage", "actual_close_date", "probability"]);
    if (!isOpen(next) && deal) {
      // Editing: ask for the actual close date first
      setAsking(next);
      return;
    }
    setValue("stage", next, { shouldDirty: true });
    setValue("probability", String(USUAL_PROBABILITY[next]), { shouldDirty: true });
    if (!isOpen(next) && !form.getValues("actual_close_date")) setValue("actual_close_date", today);
  };

  const submit = handleSubmit(async (values) => {
    setFormError(null);
    const valueCents = parseMoney(values.value);
    if (values.value.trim() === "") return setError("value", { message: "Enter a value." });
    if (valueCents === null) return setError("value", { message: "Enter an amount in dollars, such as 48,000." });
    const probability = values.probability.trim() === "" ? undefined : Number(values.probability);
    const open_ = isOpen(values.stage);

    let body: DealInput;
    if (!deal) {
      body = {
        name: values.name,
        organization_id: values.organization_id ?? undefined,
        main_contact_id: values.main_contact_id,
        stage: values.stage,
        value_cents: valueCents,
        ...(open_ ? { probability, expected_close_date: values.expected_close_date || undefined } : { actual_close_date: values.actual_close_date || null }),
      };
    } else {
      body = {};
      if (values.name !== deal.name) body.name = values.name;
      if (values.organization_id !== deal.organization_id && values.organization_id !== null) body.organization_id = values.organization_id;
      if (values.main_contact_id !== deal.main_contact_id) body.main_contact_id = values.main_contact_id;
      if (values.stage !== deal.stage) body.stage = values.stage;
      if (valueCents !== deal.value_cents) body.value_cents = valueCents;
      if (open_ && probability !== undefined && (probability !== deal.probability || values.stage !== deal.stage)) body.probability = probability;
      if (values.expected_close_date !== deal.expected_close_date) body.expected_close_date = values.expected_close_date;
      if (!open_ && (values.stage !== deal.stage || values.actual_close_date !== (deal.actual_close_date ?? ""))) {
        body.actual_close_date = values.actual_close_date || null;
      }
    }
    try {
      if (deal) await change.mutateAsync({ id: deal.id, body });
      else await add.mutateAsync(body);
      toast(deal ? "Deal saved" : "Deal added");
      onOpenChange(false);
    } catch (error) {
      setFormError(showServerErrors(error, setError, FIELDS, { value_cents: "value" }));
    }
  });

  if (open && organizations.data && organizations.data.length === 0) {
    return (
      <DialogFrame open={open} onOpenChange={onOpenChange} title="Add an organization first">
        <p className="text-soft">Every deal belongs to an organization. Add the company you're selling to, then add the deal.</p>
        <div className="mt-6 flex justify-end gap-2">
          <Button variant="secondary" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button asChild>
            <Link to="/organizations?add=1">Add an organization</Link>
          </Button>
        </div>
      </DialogFrame>
    );
  }

  return (
    <>
      <RecordDialog
        open={open && asking === null}
        onOpenChange={(next) => {
          if (asking === null) onOpenChange(next);
        }}
        title={deal ? `Edit ${deal.name}` : "Add deal"}
        onSubmit={submit}
        saving={add.isPending || change.isPending}
        error={formError}
        submitLabel={deal ? "Save" : "Add deal"}
      >
        <Field id="deal-name" label="Name" required error={errors.name?.message}>
          <Input {...described("deal-name", errors.name?.message)} {...register("name")} autoComplete="off" />
        </Field>
        <div className="grid grid-cols-2 gap-4">
          <Field id="deal-organization" label="Organization" required={!deal || deal.organization_id !== null} error={errors.organization_id?.message}>
            <Controller
              control={control}
              name="organization_id"
              render={({ field }) => (
                <RecordPicker
                  id="deal-organization"
                  value={field.value}
                  onChange={(id) => field.onChange(id)}
                  options={orgOptions}
                  placeholder={deal && deal.organization_id === null ? "No organization" : "Choose an organization"}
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
        <div className="grid grid-cols-3 gap-4">
          <Field id="deal-stage" label="Stage" required error={errors.stage?.message}>
            <Select {...described("deal-stage", errors.stage?.message)} value={chosenStage} onChange={(e) => pickStage(e.target.value as Stage)}>
              {STAGES.map((s) => (
                <option key={s} value={s}>
                  {STAGE_NAMES[s]}
                </option>
              ))}
            </Select>
          </Field>
          <Field id="deal-value" label="Value (USD)" required error={errors.value?.message}>
            <Input {...described("deal-value", errors.value?.message)} {...register("value")} inputMode="decimal" placeholder="48,000" className="num" />
          </Field>
          <Field id="deal-probability" label="Probability (%)" error={errors.probability?.message} hint={closed ? `Always ${USUAL_PROBABILITY[chosenStage]}% when ${STAGE_NAMES[chosenStage]}` : undefined}>
            {closed ? (
              // Its own key, so React makes a new input and doesn't turn the form's uncontrolled one into a controlled one
              <Input key="fixed" {...described("deal-probability", undefined, true)} value={String(USUAL_PROBABILITY[chosenStage])} disabled readOnly className="num" />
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
        <div className="grid grid-cols-2 gap-4">
          {!closed || deal ? (
            <Field id="deal-expected" label="Expected close date" required error={errors.expected_close_date?.message}>
              <Input {...described("deal-expected", errors.expected_close_date?.message)} {...register("expected_close_date")} type="date" />
            </Field>
          ) : null}
          {closed ? (
            <Field id="deal-actual" label="Actual close date" required error={errors.actual_close_date?.message}>
              <Input {...described("deal-actual", errors.actual_close_date?.message)} {...register("actual_close_date")} type="date" max={today} />
            </Field>
          ) : null}
        </div>
      </RecordDialog>
      {asking ? (
        <CloseDateDialog
          open
          stage={asking as "won" | "lost"}
          dealName={watch("name") || deal?.name || "This deal"}
          today={today}
          onConfirm={(date) => {
            setValue("stage", asking, { shouldDirty: true });
            setValue("probability", String(USUAL_PROBABILITY[asking]), { shouldDirty: true });
            setValue("actual_close_date", date, { shouldDirty: true });
            setAsking(null);
          }}
          onCancel={() => setAsking(null)}
        />
      ) : null}
    </>
  );
}

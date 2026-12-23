import { useState } from "react";
import { useForm, useWatch } from "react-hook-form";
import { useAddDeal, useChangeDeal, useOrganizations, useStages } from "@/api/queries";
import type { Deal, Stage } from "@/api/types";
import { CloseDateDialog } from "@/components/CloseDateDialog";
import { OrganizationFirst } from "@/components/OrganizationFirst";
import { RecordDialog, showServerErrors } from "@/components/RecordDialog";
import { useToast } from "@/components/Toast";
import { Field, described } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { localDate, parseMoney } from "@/lib/format";
import { isOpen, USUAL_PROBABILITY } from "@/lib/stages";
import { changedDealBody, DEAL_FIELDS, initialValues, newDealBody, type DealValues } from "./dealForm";
import { CloseDateFields, PeopleFields, StageFields } from "./DealFields";

interface DealDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  deal?: Deal;
  stage?: Stage;
  organizationId?: number | null;
  contactId?: number | null;
}

/**
 * Adding and editing a deal, shared by the Deals table, the deal's page and the pipeline's columns.
 * With no organizations yet, it says to add one first (F4).
 */
export function DealDialog({ stage = "new", organizationId = null, contactId = null, ...props }: DealDialogProps) {
  const organizations = useOrganizations();
  const stages = useStages();
  const today = stages.data?.today ?? localDate(new Date());

  // The form exists only while it's open, so each opening starts fresh
  if (!props.open) return null;
  if (organizations.data?.length === 0) {
    return (
      <OrganizationFirst onOpenChange={props.onOpenChange}>
        Every deal belongs to an organization. Add the company you're selling to, then add the deal.
      </OrganizationFirst>
    );
  }
  return <DealForm {...props} stage={stage} organizationId={organizationId} contactId={contactId} today={today} />;
}

/**
 * Choosing a stage fills in its usual probability (L6). Choosing Won or Lost while editing asks for the
 * actual close date, and cancelling returns to the form with the previous stage (L7, L8). A new deal
 * added as Won or Lost has the date in the form itself (L9).
 */
function DealForm({
  onOpenChange,
  deal: latestDeal,
  stage,
  organizationId,
  contactId,
  today,
}: {
  onOpenChange: (open: boolean) => void;
  deal?: Deal;
  stage: Stage;
  organizationId: number | null;
  contactId: number | null;
  today: string;
}) {
  // The deal as it was when the form opened. A refresh can bring a newer one, but comparing with that would send
  // this form's old values back as if they'd been changed here
  const [deal] = useState(latestDeal);
  const [asking, setAsking] = useState<"won" | "lost" | null>(null);

  const form = useForm<DealValues>({ defaultValues: initialValues(deal, stage, organizationId, contactId, today) });
  const { register, control, setValue, clearErrors, formState } = form;
  // The message at the top of the form is the form's own "root" error, so each new submit clears it
  const errors = formState.errors;
  const { submit, saving } = useSaveDeal(form, deal, () => onOpenChange(false));

  const chosenStage = useWatch({ control, name: "stage" });
  const typedName = useWatch({ control, name: "name" });
  const closed = !isOpen(chosenStage);

  const setStage = (next: Stage) => {
    setValue("stage", next, { shouldDirty: true });
    setValue("probability", String(USUAL_PROBABILITY[next]), { shouldDirty: true });
  };

  const pickStage = (next: Stage) => {
    if (next === chosenStage) return;
    clearErrors(["stage", "actual_close_date", "probability"]);
    if ((next === "won" || next === "lost") && deal) {
      // Editing: ask for the actual close date first
      setAsking(next);
      return;
    }
    setStage(next);
    if (!isOpen(next) && !form.getValues("actual_close_date")) setValue("actual_close_date", today);
  };

  return (
    <>
      <RecordDialog
        open={asking === null}
        onOpenChange={(next) => {
          if (asking === null) onOpenChange(next);
        }}
        title={deal ? `Edit ${deal.name}` : "Add deal"}
        onSubmit={submit}
        saving={saving}
        error={errors.root?.message}
        submitLabel={deal ? "Save" : "Add deal"}
      >
        <Field id="deal-name" label="Name" required error={errors.name?.message}>
          <Input {...described("deal-name", errors.name?.message)} {...register("name")} autoComplete="off" />
        </Field>
        <PeopleFields form={form} deal={deal} />
        <StageFields form={form} stage={chosenStage} onPickStage={pickStage} />
        <CloseDateFields form={form} showExpected={!closed || Boolean(deal)} showActual={closed} today={today} />
      </RecordDialog>
      {asking ? (
        <CloseDateDialog
          open
          stage={asking}
          dealName={typedName || deal?.name || "This deal"}
          today={today}
          onConfirm={(date) => {
            setStage(asking);
            setValue("actual_close_date", date, { shouldDirty: true });
            setAsking(null);
          }}
          onCancel={() => setAsking(null)}
        />
      ) : null}
    </>
  );
}

/** Checks the value, then adds the deal or saves its changes. The server's messages go beside their fields. */
function useSaveDeal(form: ReturnType<typeof useForm<DealValues>>, deal: Deal | undefined, onSaved: () => void) {
  const add = useAddDeal();
  const change = useChangeDeal();
  const toast = useToast();
  const { setError } = form;

  const submit = form.handleSubmit(async (values) => {
    if (values.value.trim() === "") return setError("value", { message: "Enter a value." });
    const valueCents = parseMoney(values.value);
    if (valueCents === null) return setError("value", { message: "Enter an amount in dollars, such as 48,000." });
    try {
      if (deal) await change.mutateAsync({ id: deal.id, body: changedDealBody(deal, values, valueCents) });
      else await add.mutateAsync(newDealBody(values, valueCents));
      toast(deal ? "Deal saved" : "Deal added");
      onSaved();
    } catch (error) {
      const message = showServerErrors(error, setError, DEAL_FIELDS, { value_cents: "value" });
      if (message) setError("root", { message });
    }
  });
  return { submit, saving: add.isPending || change.isPending };
}

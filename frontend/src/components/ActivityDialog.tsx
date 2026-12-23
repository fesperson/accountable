import { useEffect } from "react";
import { Controller, useForm } from "react-hook-form";
import { useChangeActivity, useLogActivity, useStages } from "@/api/queries";
import type { Activity, ActivityInput, ActivityType } from "@/api/types";
import { localDate } from "@/lib/format";
import { cn } from "@/lib/utils";
import { RecordDialog, showServerErrors } from "./RecordDialog";
import { useToast } from "./Toast";
import { Field, described } from "./ui/field";
import { Input, Textarea } from "./ui/input";
import { TYPE_NAMES } from "./ActivityIcon";

interface Values {
  type: ActivityType;
  description: string;
  occurred_at: string;
  follow_up_date: string;
}
const FIELDS = ["type", "description", "occurred_at", "follow_up_date"] as const;

function localDateTime(d: Date): string {
  return `${localDate(d)}T${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
}

/** Log or edit a note, call or email, with an optional follow-up date (A1, A2). */
export function ActivityDialog({
  open,
  onOpenChange,
  owner,
  activity,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  owner: { contact_id: number } | { deal_id: number };
  activity?: Activity;
}) {
  const log = useLogActivity();
  const change = useChangeActivity();
  const stages = useStages();
  const toast = useToast();
  const today = stages.data?.today ?? localDate(new Date());
  const { register, handleSubmit, reset, setError, control, formState } = useForm<Values>();
  // The message at the top of the form is the form's own "root" error, so reset and each new submit clear it
  const errors = formState.errors;

  useEffect(() => {
    if (open) {
      reset({
        type: activity?.type ?? "note",
        description: activity?.description ?? "",
        occurred_at: localDateTime(activity ? new Date(activity.occurred_at) : new Date()),
        follow_up_date: activity?.follow_up_date ?? "",
      });
    }
  }, [open, activity, reset]);

  const submit = handleSubmit(async (values) => {
    if (!values.occurred_at) return setError("occurred_at", { message: "Enter when it happened." });
    const occurred_at = new Date(values.occurred_at).toISOString();
    const follow_up_date = values.follow_up_date || null;
    try {
      if (activity) {
        // Only the fields that changed, so two tabs editing the same activity don't undo each other's other changes (spec section 5)
        const changed: ActivityInput = {};
        if (values.type !== activity.type) changed.type = values.type;
        if (values.description !== activity.description) changed.description = values.description;
        // Compared as the form shows it, to the minute, so an untouched time isn't sent back without its seconds
        if (values.occurred_at !== localDateTime(new Date(activity.occurred_at))) changed.occurred_at = occurred_at;
        if (follow_up_date !== activity.follow_up_date) changed.follow_up_date = follow_up_date;
        if (Object.keys(changed).length > 0) {
          await change.mutateAsync({ id: activity.id, body: changed });
          toast("Activity saved");
        }
      } else {
        await log.mutateAsync({
          ...owner,
          type: values.type,
          description: values.description,
          occurred_at,
          follow_up_date,
        });
        toast(`${TYPE_NAMES[values.type]} logged`);
      }
      onOpenChange(false);
    } catch (error) {
      const message = showServerErrors(error, setError, FIELDS);
      if (message) setError("root", { message });
    }
  });

  return (
    <RecordDialog
      open={open}
      onOpenChange={onOpenChange}
      title={activity ? "Edit activity" : "Log activity"}
      onSubmit={submit}
      saving={log.isPending || change.isPending}
      error={errors.root?.message}
      submitLabel={activity ? "Save" : "Log activity"}
    >
      <fieldset>
        <legend className="mb-1.5 text-[14px] font-semibold">
          Type
          <span className="ml-0.5 text-raspberry-dark" aria-hidden>
            *
          </span>
        </legend>
        <Controller
          control={control}
          name="type"
          render={({ field }) => (
            <div role="radiogroup" aria-label="Type" className="inline-flex gap-1 rounded-[10px] bg-light p-1">
              {(["note", "call", "email"] as const).map((t) => (
                <label
                  key={t}
                  className={cn(
                    "cursor-pointer rounded-lg px-4 py-1.5 text-[14px] font-semibold has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-cerulean",
                    field.value === t
                      ? "bg-white text-ink shadow-[0_1px_2px_rgba(7,59,76,.12)]"
                      : "text-soft hover:text-ink",
                  )}
                >
                  <input
                    type="radio"
                    className="sr-only"
                    name="activity-type"
                    value={t}
                    checked={field.value === t}
                    onChange={() => field.onChange(t)}
                  />
                  {TYPE_NAMES[t]}
                </label>
              ))}
            </div>
          )}
        />
      </fieldset>
      <Field id="activity-description" label="Description" required error={errors.description?.message}>
        <Textarea
          {...described("activity-description", errors.description?.message)}
          {...register("description")}
          rows={4}
          placeholder="What happened, or what was agreed"
        />
      </Field>
      <div className="grid grid-cols-2 gap-4">
        <Field
          id="activity-when"
          label="When it happened"
          required
          error={errors.occurred_at?.message}
          hint="Can't be later than today"
        >
          <Input
            {...described("activity-when", errors.occurred_at?.message, true)}
            {...register("occurred_at")}
            type="datetime-local"
            max={`${today}T23:59`}
          />
        </Field>
        <Field
          id="activity-follow-up"
          label="Follow-up date"
          error={errors.follow_up_date?.message}
          hint="Optional. For work still to do"
        >
          <Input
            {...described("activity-follow-up", errors.follow_up_date?.message, true)}
            {...register("follow_up_date")}
            type="date"
          />
        </Field>
      </div>
    </RecordDialog>
  );
}

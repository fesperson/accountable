import { useEffect, useMemo, useState } from "react";
import { Controller, useForm } from "react-hook-form";
import { Link } from "react-router";
import { useAddContact, useChangeContact, useOrganizations } from "@/api/queries";
import type { Contact, ContactInput, ContactStatus } from "@/api/types";
import { RecordDialog, showServerErrors } from "@/components/RecordDialog";
import { RecordPicker } from "@/components/RecordPicker";
import { useToast } from "@/components/Toast";
import { Button } from "@/components/ui/button";
import { DialogFrame } from "@/components/ui/dialog";
import { Field, described } from "@/components/ui/field";
import { Input, Select } from "@/components/ui/input";
import { STATUS_NAMES, STATUSES } from "@/lib/stages";

interface Values {
  name: string;
  organization_id: number | null;
  job_title: string;
  email: string;
  phone: string;
  status: ContactStatus;
}
const FIELDS = ["name", "organization_id", "job_title", "email", "phone", "status"] as const;

export function ContactDialog({
  open,
  onOpenChange,
  contact,
  organizationId = null,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  contact?: Contact;
  organizationId?: number | null;
}) {
  const organizations = useOrganizations();
  const add = useAddContact();
  const change = useChangeContact();
  const toast = useToast();
  const [formError, setFormError] = useState<string | null>(null);
  const { register, handleSubmit, reset, setError, control, formState } = useForm<Values>();
  const errors = formState.errors;

  useEffect(() => {
    if (open) {
      reset({
        name: contact?.name ?? "",
        organization_id: contact ? contact.organization_id : organizationId,
        job_title: contact?.job_title ?? "",
        email: contact?.email ?? "",
        phone: contact?.phone ?? "",
        status: contact?.status ?? "lead",
      });
      setFormError(null);
    }
  }, [open, contact, organizationId, reset]);

  const options = useMemo(() => (organizations.data ?? []).map((o) => ({ id: o.id, name: o.name, detail: o.industry })), [organizations.data]);

  const submit = handleSubmit(async (values) => {
    setFormError(null);
    const body: ContactInput = {};
    if (!contact || values.name !== contact.name) body.name = values.name;
    if (values.organization_id !== null && values.organization_id !== contact?.organization_id) body.organization_id = values.organization_id;
    for (const key of ["job_title", "email", "phone"] as const) {
      if (!contact || values[key] !== (contact[key] ?? "")) body[key] = values[key] || null;
    }
    if (!contact || values.status !== contact.status) body.status = values.status;
    try {
      if (contact) {
        await change.mutateAsync({ id: contact.id, body });
        toast("Contact saved");
      } else {
        await add.mutateAsync(body);
        toast("Contact added");
      }
      onOpenChange(false);
    } catch (error) {
      setFormError(showServerErrors(error, setError, FIELDS));
    }
  });

  if (open && organizations.data && organizations.data.length === 0) {
    return (
      <DialogFrame open={open} onOpenChange={onOpenChange} title="Add an organization first">
        <p className="text-soft">Every contact belongs to an organization. Add the company they work for, then add them.</p>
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

  const orgRequired = !contact || contact.organization_id !== null;
  return (
    <RecordDialog
      open={open}
      onOpenChange={onOpenChange}
      title={contact ? `Edit ${contact.name}` : "Add contact"}
      onSubmit={submit}
      saving={add.isPending || change.isPending}
      error={formError}
      submitLabel={contact ? "Save" : "Add contact"}
    >
      <Field id="contact-name" label="Name" required error={errors.name?.message}>
        <Input {...described("contact-name", errors.name?.message)} {...register("name")} autoComplete="off" />
      </Field>
      <div className="grid grid-cols-2 gap-4">
        <Field id="contact-organization" label="Organization" required={orgRequired} error={errors.organization_id?.message}>
          <Controller
            control={control}
            name="organization_id"
            render={({ field }) => (
              <RecordPicker
                id="contact-organization"
                value={field.value}
                onChange={(id) => field.onChange(id)}
                options={options}
                placeholder={orgRequired ? "Choose an organization" : "No organization"}
                noun="organization"
                invalid={Boolean(errors.organization_id)}
                describedBy={errors.organization_id ? "contact-organization-error" : undefined}
              />
            )}
          />
        </Field>
        <Field id="contact-title" label="Job title" error={errors.job_title?.message}>
          <Input {...described("contact-title", errors.job_title?.message)} {...register("job_title")} autoComplete="off" />
        </Field>
      </div>
      <div className="grid grid-cols-2 gap-4">
        <Field id="contact-email" label="Email" error={errors.email?.message}>
          <Input {...described("contact-email", errors.email?.message)} {...register("email")} type="email" autoComplete="off" />
        </Field>
        <Field id="contact-phone" label="Phone" error={errors.phone?.message}>
          <Input {...described("contact-phone", errors.phone?.message)} {...register("phone")} type="tel" autoComplete="off" />
        </Field>
      </div>
      <Field id="contact-status" label="Status" required error={errors.status?.message} className="w-1/2 pr-2">
        <Select {...described("contact-status", errors.status?.message)} {...register("status")}>
          {STATUSES.map((s) => (
            <option key={s} value={s}>
              {STATUS_NAMES[s]}
            </option>
          ))}
        </Select>
      </Field>
    </RecordDialog>
  );
}

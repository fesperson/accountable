import { useEffect, useMemo } from "react";
import { Controller, useForm, type Control, type FieldErrors, type UseFormRegister } from "react-hook-form";
import { useAddContact, useChangeContact, useOrganizations } from "@/api/queries";
import type { Contact, ContactInput, ContactStatus, Organization } from "@/api/types";
import { OrganizationFirst } from "@/components/OrganizationFirst";
import { RecordDialog, showServerErrors } from "@/components/RecordDialog";
import { RecordPicker } from "@/components/RecordPicker";
import { useToast } from "@/components/Toast";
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

function initialValues(contact: Contact | undefined, organizationId: number | null): Values {
  return {
    name: contact?.name ?? "",
    organization_id: contact ? contact.organization_id : organizationId,
    job_title: contact?.job_title ?? "",
    email: contact?.email ?? "",
    phone: contact?.phone ?? "",
    status: contact?.status ?? "lead",
  };
}

/** Every field for a new contact. When editing, only the ones that changed (spec section 5). */
function contactBody(contact: Contact | undefined, values: Values): ContactInput {
  const body: ContactInput = {};
  if (!contact || values.name !== contact.name) body.name = values.name;
  if (values.organization_id !== null && values.organization_id !== contact?.organization_id)
    body.organization_id = values.organization_id;
  for (const key of ["job_title", "email", "phone"] as const) {
    if (!contact || values[key] !== (contact[key] ?? "")) body[key] = values[key] || null;
  }
  if (!contact || values.status !== contact.status) body.status = values.status;
  return body;
}

interface ContactDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  contact?: Contact;
  organizationId?: number | null;
}

/** Adding and editing a contact. With no organizations yet, it says to add one first (F4). */
export function ContactDialog({ organizationId = null, ...props }: ContactDialogProps) {
  const organizations = useOrganizations();
  if (props.open && organizations.data?.length === 0) {
    return (
      <OrganizationFirst onOpenChange={props.onOpenChange}>
        Every contact belongs to an organization. Add the company they work for, then add them.
      </OrganizationFirst>
    );
  }
  return <ContactForm {...props} organizationId={organizationId} organizations={organizations.data ?? []} />;
}

function ContactForm({
  open,
  onOpenChange,
  contact,
  organizationId,
  organizations,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  contact?: Contact;
  organizationId: number | null;
  organizations: Organization[];
}) {
  const add = useAddContact();
  const change = useChangeContact();
  const toast = useToast();
  const { register, handleSubmit, reset, setError, control, formState } = useForm<Values>();
  // The message at the top of the form is the form's own "root" error, so reset and each new submit clear it
  const errors = formState.errors;

  useEffect(() => {
    if (open) reset(initialValues(contact, organizationId));
  }, [open, contact, organizationId, reset]);

  const submit = handleSubmit(async (values) => {
    const body = contactBody(contact, values);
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
      const message = showServerErrors(error, setError, FIELDS);
      if (message) setError("root", { message });
    }
  });

  return (
    <RecordDialog
      open={open}
      onOpenChange={onOpenChange}
      title={contact ? `Edit ${contact.name}` : "Add contact"}
      onSubmit={submit}
      saving={add.isPending || change.isPending}
      error={errors.root?.message}
      submitLabel={contact ? "Save" : "Add contact"}
    >
      <Field id="contact-name" label="Name" required error={errors.name?.message}>
        <Input {...described("contact-name", errors.name?.message)} {...register("name")} autoComplete="off" />
      </Field>
      <div className="grid grid-cols-2 gap-4">
        <OrganizationField
          control={control}
          error={errors.organization_id?.message}
          required={contact?.organization_id !== null}
          organizations={organizations}
        />
        <Field id="contact-title" label="Job title" error={errors.job_title?.message}>
          <Input
            {...described("contact-title", errors.job_title?.message)}
            {...register("job_title")}
            autoComplete="off"
          />
        </Field>
      </div>
      <ReachFields register={register} errors={errors} />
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

/** The searchable list of organizations. Only a contact whose organization was deleted can be without one. */
function OrganizationField({
  control,
  error,
  required,
  organizations,
}: {
  control: Control<Values>;
  error?: string;
  required: boolean;
  organizations: Organization[];
}) {
  const options = useMemo(
    () => organizations.map((o) => ({ id: o.id, name: o.name, detail: o.industry })),
    [organizations],
  );
  return (
    <Field id="contact-organization" label="Organization" required={required} error={error}>
      <Controller
        control={control}
        name="organization_id"
        render={({ field }) => (
          <RecordPicker
            id="contact-organization"
            value={field.value}
            onChange={(id) => field.onChange(id)}
            options={options}
            placeholder={required ? "Choose an organization" : "No organization"}
            noun="organization"
            invalid={Boolean(error)}
            describedBy={error ? "contact-organization-error" : undefined}
          />
        )}
      />
    </Field>
  );
}

/** The email address and phone number. */
function ReachFields({ register, errors }: { register: UseFormRegister<Values>; errors: FieldErrors<Values> }) {
  return (
    <div className="grid grid-cols-2 gap-4">
      <Field id="contact-email" label="Email" error={errors.email?.message}>
        <Input
          {...described("contact-email", errors.email?.message)}
          {...register("email")}
          type="email"
          autoComplete="off"
        />
      </Field>
      <Field id="contact-phone" label="Phone" error={errors.phone?.message}>
        <Input
          {...described("contact-phone", errors.phone?.message)}
          {...register("phone")}
          type="tel"
          autoComplete="off"
        />
      </Field>
    </div>
  );
}

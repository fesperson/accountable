import { useEffect, useMemo } from "react";
import { useForm } from "react-hook-form";
import { useAddOrganization, useChangeOrganization, useOrganizations } from "@/api/queries";
import type { Organization, OrganizationDetail, OrganizationInput } from "@/api/types";
import { RecordDialog, showServerErrors } from "@/components/RecordDialog";
import { useToast } from "@/components/Toast";
import { Field, described } from "@/components/ui/field";
import { Input, Textarea } from "@/components/ui/input";

interface Values {
  name: string;
  website: string;
  industry: string;
  notes: string;
}
const FIELDS = ["name", "website", "industry", "notes"] as const;

export function OrganizationDialog({
  open,
  onOpenChange,
  organization,
  onAdded,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  organization?: Organization;
  onAdded?: (org: OrganizationDetail) => void;
}) {
  const add = useAddOrganization();
  const change = useChangeOrganization();
  const organizations = useOrganizations();
  const toast = useToast();
  const { register, handleSubmit, reset, setError, formState } = useForm<Values>();
  // The message at the top of the form is the form's own "root" error, so reset and each new submit clear it
  const errors = formState.errors;

  useEffect(() => {
    if (open) {
      reset({
        name: organization?.name ?? "",
        website: organization?.website ?? "",
        industry: organization?.industry ?? "",
        notes: organization?.notes ?? "",
      });
    }
  }, [open, organization, reset]);

  // The form suggests industries already in use
  const industries = useMemo(
    () => [...new Set((organizations.data ?? []).map((o) => o.industry).filter(Boolean) as string[])].sort(),
    [organizations.data],
  );

  const submit = handleSubmit(async (values) => {
    const body: OrganizationInput = {};
    for (const key of FIELDS) {
      const before = organization ? (organization[key] ?? "") : "";
      if (organization && values[key] === before) continue;
      if (key === "name") body.name = values.name;
      else body[key] = values[key] || null;
    }
    try {
      if (organization) {
        await change.mutateAsync({ id: organization.id, body });
        toast("Organization saved");
      } else {
        const created = await add.mutateAsync(body);
        toast("Organization added");
        onAdded?.(created);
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
      title={organization ? `Edit ${organization.name}` : "Add organization"}
      onSubmit={submit}
      saving={add.isPending || change.isPending}
      error={errors.root?.message}
      submitLabel={organization ? "Save" : "Add organization"}
    >
      <Field id="org-name" label="Name" required error={errors.name?.message}>
        <Input {...described("org-name", errors.name?.message)} {...register("name")} autoComplete="off" />
      </Field>
      <div className="grid grid-cols-2 gap-4">
        <Field id="org-website" label="Website" error={errors.website?.message}>
          <Input
            {...described("org-website", errors.website?.message)}
            {...register("website")}
            placeholder="example.com"
            autoComplete="off"
          />
        </Field>
        <Field id="org-industry" label="Industry" error={errors.industry?.message}>
          <Input
            {...described("org-industry", errors.industry?.message)}
            {...register("industry")}
            list="industries"
            autoComplete="off"
          />
          <datalist id="industries">
            {industries.map((i) => (
              <option key={i} value={i} />
            ))}
          </datalist>
        </Field>
      </div>
      <Field id="org-notes" label="Notes" error={errors.notes?.message}>
        <Textarea {...described("org-notes", errors.notes?.message)} {...register("notes")} rows={4} />
      </Field>
    </RecordDialog>
  );
}

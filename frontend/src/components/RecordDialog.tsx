import type { FormEvent, ReactNode } from "react";
import type { FieldValues, Path, UseFormSetError } from "react-hook-form";
import { ApiError, errorMessage } from "@/api/client";
import { DialogFrame } from "./ui/dialog";
import { Button } from "./ui/button";

/** The add and edit dialog frame (F1, F2). Fields go inside as children. */
export function RecordDialog({
  open,
  onOpenChange,
  title,
  description,
  onSubmit,
  saving,
  error,
  submitLabel = "Save",
  children,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description?: ReactNode;
  onSubmit: (event: FormEvent<HTMLFormElement>) => void;
  saving?: boolean;
  error?: string | null;
  submitLabel?: string;
  children: ReactNode;
}) {
  return (
    <DialogFrame open={open} onOpenChange={onOpenChange} title={title} description={description}>
      <form onSubmit={onSubmit} noValidate>
        <p className="-mt-2 mb-4 text-[13px] text-soft">
          Fields marked <span className="font-semibold text-raspberry-dark">*</span> are required.
        </p>
        {error ? (
          <p
            role="alert"
            className="mb-4 rounded-lg bg-[color-mix(in_srgb,var(--color-raspberry)_10%,white)] px-3 py-2.5 text-[14px] font-medium text-raspberry-dark"
          >
            {error}
          </p>
        ) : null}
        <div className="grid gap-4">{children}</div>
        <div className="mt-7 flex justify-end gap-2">
          <Button variant="secondary" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button type="submit" disabled={saving}>
            {saving ? "Saving…" : submitLabel}
          </Button>
        </div>
      </form>
    </DialogFrame>
  );
}

/**
 * Puts the server's messages beside their fields. Returns the message to show at the top of the form,
 * or null when every message found its field.
 */
export function showServerErrors<T extends FieldValues>(
  error: unknown,
  setError: UseFormSetError<T>,
  fieldNames: readonly string[],
  rename: Record<string, string> = {},
): string | null {
  if (!(error instanceof ApiError)) return errorMessage(error);
  const entries = Object.entries(error.fields);
  let unplaced = entries.length === 0;
  for (const [field, message] of entries) {
    const name = rename[field] ?? field;
    if (fieldNames.includes(name)) setError(name as Path<T>, { type: "server", message }, { shouldFocus: true });
    else unplaced = true;
  }
  if (!unplaced) return null;
  const extra = entries.filter(([f]) => !fieldNames.includes(rename[f] ?? f)).map(([, m]) => m);
  return extra.length ? extra.join(" ") : error.message;
}

import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

/** A label, its control, and the server's message beside it (F1, F2). */
export function Field({
  id,
  label,
  required,
  error,
  hint,
  children,
  className,
}: {
  id: string;
  label: string;
  required?: boolean;
  error?: string;
  hint?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("grid gap-1.5", className)}>
      <label htmlFor={id} className="text-[14px] font-semibold">
        {label}
        {required ? (
          <span className="ml-0.5 text-raspberry-text" aria-hidden>
            *
          </span>
        ) : null}
        {required ? <span className="sr-only"> (required)</span> : null}
      </label>
      {children}
      {error ? (
        <p id={`${id}-error`} className="text-[13.5px] font-medium text-raspberry-text" role="alert">
          {error}
        </p>
      ) : hint ? (
        <p id={`${id}-hint`} className="text-[13px] text-soft">
          {hint}
        </p>
      ) : null}
    </div>
  );
}

/** Props that tie a control to its Field's message. */
export function described(id: string, error?: string, hint?: boolean) {
  return {
    id,
    "aria-invalid": error ? true : undefined,
    "aria-describedby": error ? `${id}-error` : hint ? `${id}-hint` : undefined,
  } as const;
}

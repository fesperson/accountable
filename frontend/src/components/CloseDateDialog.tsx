import { useRef, useState, type FormEvent } from "react";
import { DialogFrame } from "./ui/dialog";
import { Button } from "./ui/button";
import { Field, described } from "./ui/field";
import { Input } from "./ui/input";

/**
 * Asks for the actual close date when a deal moves to Won or Lost (L7). It starts at today and can't be in
 * the future. Cancelling reports back, so the caller can put things back as they were (L8).
 */
export function CloseDateDialog({
  open,
  stage,
  dealName,
  today,
  onConfirm,
  onCancel,
}: {
  open: boolean;
  stage: "won" | "lost";
  dealName: string;
  today: string;
  onConfirm: (date: string) => void;
  onCancel: () => void;
}) {
  const dateInput = useRef<HTMLInputElement>(null);
  const [value, setValue] = useState(today);
  const [error, setError] = useState<string | null>(null);
  const word = stage === "won" ? "won" : "lost";

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (!value) return setError(`Enter the date the deal was ${word}.`);
    if (value > today) return setError("The actual close date can't be in the future.");
    onConfirm(value);
  };

  return (
    <DialogFrame
      open={open}
      initialFocus={dateInput}
      onOpenChange={(next) => {
        if (!next) onCancel();
      }}
      title={`When was it ${word}?`}
      description={
        <>
          <span className="font-semibold text-ink">{dealName}</span> moves to {stage === "won" ? "Won" : "Lost"}. The
          dashboard counts it in the month of this date.
        </>
      }
      className="w-[min(460px,calc(100vw-32px))]"
    >
      <form onSubmit={submit} noValidate>
        <Field id="actual-close-date" label="Actual close date" required error={error ?? undefined}>
          <Input
            ref={dateInput}
            type="date"
            {...described("actual-close-date", error ?? undefined)}
            value={value}
            max={today}
            onChange={(e) => {
              setValue(e.target.value);
              setError(null);
            }}
          />
        </Field>
        <div className="mt-7 flex justify-end gap-2">
          <Button variant="secondary" onClick={onCancel}>
            Cancel
          </Button>
          <Button type="submit">Move to {stage === "won" ? "Won" : "Lost"}</Button>
        </div>
      </form>
    </DialogFrame>
  );
}

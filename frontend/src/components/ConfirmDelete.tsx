import { useState, type ReactNode } from "react";
import { errorMessage } from "@/api/client";
import { AlertDialog, AlertFrame } from "./ui/dialog";
import { Button } from "./ui/button";

/** Deleting asks first, and says what will happen to the linked records (O3, K4, L12). */
export function ConfirmDelete({
  open,
  onOpenChange,
  title,
  description,
  confirmLabel,
  onConfirm,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description: ReactNode;
  confirmLabel: string;
  onConfirm: () => Promise<unknown>;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const confirm = async () => {
    setBusy(true);
    setError(null);
    try {
      await onConfirm();
      onOpenChange(false);
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  };
  return (
    <AlertFrame
      open={open}
      onOpenChange={(next) => {
        if (!next) setError(null);
        onOpenChange(next);
      }}
      title={title}
      description={description}
    >
      {error ? (
        <p role="alert" className="mt-4 text-[14px] font-medium text-raspberry-dark">
          {error}
        </p>
      ) : null}
      <div className="mt-7 flex justify-end gap-2">
        <AlertDialog.Cancel asChild>
          <Button variant="secondary">Cancel</Button>
        </AlertDialog.Cancel>
        <Button variant="danger" onClick={confirm} disabled={busy}>
          {busy ? "Deleting…" : confirmLabel}
        </Button>
      </div>
    </AlertFrame>
  );
}

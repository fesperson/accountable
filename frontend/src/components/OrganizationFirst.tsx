import type { ReactNode } from "react";
import { Link } from "react-router";
import { Button } from "./ui/button";
import { DialogFrame } from "./ui/dialog";

/** Shown in place of the contact or deal form when there are no organizations to choose from yet (F4). */
export function OrganizationFirst({
  onOpenChange,
  children,
}: {
  onOpenChange: (open: boolean) => void;
  children: ReactNode;
}) {
  return (
    <DialogFrame open onOpenChange={onOpenChange} title="Add an organization first">
      <p className="text-soft">{children}</p>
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

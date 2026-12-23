import { AlertDialog, Dialog } from "radix-ui";
import type { ReactNode, RefObject } from "react";
import { X } from "lucide-react";
import { cn } from "@/lib/utils";

const overlay = "fixed inset-0 z-40 bg-midnight/45 animate-[fade-in_120ms_ease-out]";
const content =
  "fixed top-1/2 left-1/2 z-50 max-h-[calc(100vh-48px)] w-[min(560px,calc(100vw-32px))] -translate-x-1/2 -translate-y-1/2 overflow-y-auto rounded-[18px] bg-panel p-7 shadow-dialog animate-[dialog-in_140ms_ease-out] focus:outline-none";

export function DialogFrame({
  open,
  onOpenChange,
  title,
  description,
  children,
  className,
  initialFocus,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description?: ReactNode;
  children: ReactNode;
  className?: string;
  /** What gets the focus when the dialog opens. Without it, that's the first button or field. */
  initialFocus?: RefObject<HTMLElement | null>;
}) {
  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className={overlay} />
        <Dialog.Content
          className={cn(content, className)}
          aria-describedby={description ? undefined : undefined}
          onOpenAutoFocus={(event) => {
            if (!initialFocus?.current) return;
            // Radix would focus the first control, the Close button
            event.preventDefault();
            initialFocus.current.focus();
          }}
        >
          <div className="mb-5 flex items-start justify-between gap-4">
            <div>
              <Dialog.Title className="text-[21px] font-semibold tracking-[-0.015em]">{title}</Dialog.Title>
              {description ? <Dialog.Description className="mt-1 text-soft">{description}</Dialog.Description> : null}
            </div>
            <Dialog.Close
              className="-mt-1 -mr-2 grid h-9 w-9 cursor-pointer place-items-center rounded-lg text-soft hover:bg-light"
              aria-label="Close"
            >
              <X size={18} aria-hidden />
            </Dialog.Close>
          </div>
          {children}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

export function AlertFrame({
  open,
  onOpenChange,
  title,
  description,
  children,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description: ReactNode;
  children: ReactNode;
}) {
  return (
    <AlertDialog.Root open={open} onOpenChange={onOpenChange}>
      <AlertDialog.Portal>
        <AlertDialog.Overlay className={overlay} />
        <AlertDialog.Content className={cn(content, "w-[min(480px,calc(100vw-32px))]")}>
          <AlertDialog.Title className="text-[21px] font-semibold tracking-[-0.015em]">{title}</AlertDialog.Title>
          <AlertDialog.Description className="mt-2 text-soft">{description}</AlertDialog.Description>
          {children}
        </AlertDialog.Content>
      </AlertDialog.Portal>
    </AlertDialog.Root>
  );
}

export { AlertDialog, Dialog };

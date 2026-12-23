import { Popover } from "radix-ui";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

export function PopoverPanel({ children, className, ...props }: Popover.PopoverContentProps & { children: ReactNode }) {
  return (
    <Popover.Portal>
      <Popover.Content
        sideOffset={6}
        align="start"
        className={cn(
          "z-[60] rounded-xl bg-white shadow-dialog animate-[fade-in_100ms_ease-out] focus:outline-none",
          className,
        )}
        {...props}
      >
        {children}
      </Popover.Content>
    </Popover.Portal>
  );
}

export { Popover };

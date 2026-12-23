import { Command } from "cmdk";
import { Search } from "lucide-react";
import type { ComponentProps } from "react";
import { cn } from "@/lib/utils";

export function CommandInput({ className, ...props }: ComponentProps<typeof Command.Input>) {
  return (
    <div className="flex items-center gap-2 border-b border-line px-3">
      <Search size={16} className="text-soft" aria-hidden />
      <Command.Input
        className={cn("h-11 w-full bg-transparent text-[15px] outline-none placeholder:text-soft/70", className)}
        {...props}
      />
    </div>
  );
}

export function CommandList({ className, ...props }: ComponentProps<typeof Command.List>) {
  return <Command.List className={cn("thin-scroll max-h-72 overflow-y-auto p-1.5", className)} {...props} />;
}

export function CommandGroup({ className, ...props }: ComponentProps<typeof Command.Group>) {
  return (
    <Command.Group
      className={cn(
        "[&_[cmdk-group-heading]]:px-2.5 [&_[cmdk-group-heading]]:pt-2 [&_[cmdk-group-heading]]:pb-1 [&_[cmdk-group-heading]]:text-[12.5px] [&_[cmdk-group-heading]]:font-semibold [&_[cmdk-group-heading]]:text-soft",
        className,
      )}
      {...props}
    />
  );
}

export function CommandItem({ className, ...props }: ComponentProps<typeof Command.Item>) {
  return (
    <Command.Item
      className={cn(
        "flex cursor-pointer items-center justify-between gap-3 rounded-lg px-2.5 py-2 text-[14.5px] data-[selected=true]:bg-list-active",
        className,
      )}
      {...props}
    />
  );
}

export { Command };

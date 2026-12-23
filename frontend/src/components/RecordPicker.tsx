import { useId, useMemo, useState } from "react";
import { Check, ChevronsUpDown } from "lucide-react";
import { Command, CommandGroup, CommandInput, CommandItem, CommandList } from "./ui/command";
import { Popover, PopoverPanel } from "./ui/popover";
import { fieldClass } from "./ui/input";
import { cn } from "@/lib/utils";

export interface PickerOption {
  id: number;
  name: string;
  detail?: string | null;
  /** Shown in the first group, such as the deal's organization's own contacts */
  first?: boolean;
}

/** A searchable list for choosing an organization or contact (F3). */
export function RecordPicker({
  id,
  value,
  onChange,
  options,
  placeholder,
  noun,
  firstGroup,
  otherGroup,
  allowNone,
  invalid,
  describedBy,
}: {
  id: string;
  value: number | null;
  onChange: (id: number | null) => void;
  options: PickerOption[];
  placeholder: string;
  noun: string;
  firstGroup?: string;
  otherGroup?: string;
  allowNone?: boolean;
  invalid?: boolean;
  describedBy?: string;
}) {
  const [open, setOpen] = useState(false);
  const panelId = useId();
  const chosen = options.find((o) => o.id === value);
  const [first, others] = useMemo(() => [options.filter((o) => o.first), options.filter((o) => !o.first)], [options]);

  const item = (o: PickerOption) => (
    <CommandItem
      key={o.id}
      value={`${o.name} ${o.detail ?? ""} #${o.id}`}
      onSelect={() => {
        onChange(o.id);
        setOpen(false);
      }}
    >
      <span>
        {o.name}
        {o.detail ? <span className="ml-2 text-[13px] text-soft">{o.detail}</span> : null}
      </span>
      {o.id === value ? <Check size={16} className="text-green-text" aria-hidden /> : null}
    </CommandItem>
  );

  return (
    <Popover.Root open={open} onOpenChange={setOpen}>
      <Popover.Trigger asChild>
        <button
          id={id}
          type="button"
          role="combobox"
          aria-expanded={open}
          aria-controls={panelId}
          aria-invalid={invalid || undefined}
          aria-describedby={describedBy}
          className={cn(
            fieldClass,
            "flex h-10 cursor-pointer items-center justify-between text-left",
            !chosen && "text-soft",
          )}
        >
          <span className="truncate">{chosen ? chosen.name : placeholder}</span>
          <ChevronsUpDown size={16} className="shrink-0 text-soft" aria-hidden />
        </button>
      </Popover.Trigger>
      <PopoverPanel id={panelId} className="w-[var(--radix-popover-trigger-width)]">
        <Command loop>
          <CommandInput
            placeholder={`Type to find ${noun === "organization" ? "an" : "a"} ${noun}`}
            aria-label={`Find ${noun === "organization" ? "an" : "a"} ${noun}`}
          />
          <CommandList>
            <Command.Empty className="px-3 py-4 text-[14px] text-soft">No {noun}s match.</Command.Empty>
            {allowNone ? (
              <CommandItem
                value="__none__ no one none"
                onSelect={() => {
                  onChange(null);
                  setOpen(false);
                }}
              >
                <span className="text-soft">No {noun}</span>
              </CommandItem>
            ) : null}
            {first.length ? <CommandGroup heading={firstGroup}>{first.map(item)}</CommandGroup> : null}
            {others.length ? (
              <CommandGroup heading={first.length ? otherGroup : undefined}>{others.map(item)}</CommandGroup>
            ) : null}
          </CommandList>
        </Command>
      </PopoverPanel>
    </Popover.Root>
  );
}

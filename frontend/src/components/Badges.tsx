import type { ContactStatus, Stage } from "@/api/types";
import { STAGE_NAMES, STAGE_STYLE, STATUS_NAMES } from "@/lib/stages";
import { cn } from "@/lib/utils";

/** A stage with its color and its name, so nothing depends on color alone. */
export function StageBadge({ stage, className }: { stage: Stage; className?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-2 font-medium whitespace-nowrap", className)}>
      <i
        className="inline-block h-3 w-3 shrink-0 rounded-[4px]"
        style={{ background: STAGE_STYLE[stage].fill }}
        aria-hidden
      />
      {STAGE_NAMES[stage]}
    </span>
  );
}

export function LateBadge({ className }: { className?: string }) {
  return (
    <span
      className={cn(
        "inline-block rounded-md bg-raspberry-dark px-[7px] py-1 font-sans text-[11.5px] leading-none font-semibold tracking-normal text-white",
        className,
      )}
    >
      Late
    </span>
  );
}

const STATUS_STYLE: Record<ContactStatus, string> = {
  lead: "bg-light text-soft",
  qualified: "bg-[color-mix(in_srgb,var(--color-marigold)_22%,white)] text-marigold-text",
  customer: "bg-[color-mix(in_srgb,var(--color-green)_18%,white)] text-green-text",
};

export function StatusBadge({ status }: { status: ContactStatus }) {
  return (
    <span
      className={cn(
        "inline-block rounded-full px-2.5 py-0.5 text-[13px] font-semibold whitespace-nowrap",
        STATUS_STYLE[status],
      )}
    >
      {STATUS_NAMES[status]}
    </span>
  );
}

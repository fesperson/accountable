import { FileText, Mail, Phone } from "lucide-react";

/** The mockup's stage change icon: a card moving between two columns. */
function StageIcon({ size = 18, strokeWidth = 1.8 }: { size?: number; strokeWidth?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <rect x="3" y="4" width="5" height="16" rx="1.5" />
      <rect x="16" y="4" width="5" height="10" rx="1.5" />
      <path d="M10.5 9h3" />
    </svg>
  );
}
import type { ActivityType } from "@/api/types";
import { cn } from "@/lib/utils";

const ICONS = { call: Phone, email: Mail, note: FileText, stage: StageIcon } as const;
export const TYPE_NAMES: Record<ActivityType, string> = { note: "Note", call: "Call", email: "Email" };

/** The round icon for a note, call, email or stage change. */
export function ActivityIcon({ type, className }: { type: ActivityType | "stage"; className?: string }) {
  const Icon = ICONS[type];
  return (
    <span
      className={cn(
        "grid h-[38px] w-[38px] shrink-0 place-items-center rounded-full",
        type === "stage" ? "bg-stage-icon text-stage-icon-text" : "bg-light text-ink",
        className,
      )}
      aria-hidden
    >
      <Icon size={18} strokeWidth={1.8} />
    </span>
  );
}

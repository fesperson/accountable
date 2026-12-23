import { useState } from "react";
import { Link } from "react-router";
import { Check } from "lucide-react";
import type { Activity } from "@/api/types";
import { Panel } from "@/components/Band";
import { followUpLabel } from "@/lib/format";
import { cn } from "@/lib/utils";

export const FIRST_SHOWN = 8;

/** Follow-ups not done yet: overdue first, then today's, then upcoming. The first 8 show (D6). */
export function FollowUps({ followUps, onDone }: { followUps: Activity[]; onDone: (activity: Activity) => void }) {
  const [all, setAll] = useState(false);
  const shown = all ? followUps : followUps.slice(0, FIRST_SHOWN);
  const more = followUps.length - shown.length;
  return (
    <Panel aria-labelledby="follow-ups-heading">
      <h2 id="follow-ups-heading" className="text-[21px] tracking-[-0.015em]">
        Follow-ups
      </h2>
      {followUps.length === 0 ? (
        <p className="mt-4 text-soft">
          Nothing to follow up. Log an activity with a follow-up date, from a contact or a deal, and it shows here until
          it's done.
        </p>
      ) : (
        <ul className="mt-3.5" data-testid="follow-ups">
          {shown.map((f) => {
            const record = f.deal
              ? { to: `/deals/${f.deal.id}` }
              : f.contact
                ? { to: `/contacts/${f.contact.id}` }
                : null;
            return (
              <li
                key={f.id}
                className="grid grid-cols-[126px_1fr_auto] items-center gap-3.5 py-2.5"
                data-testid="follow-up"
              >
                <span
                  className={cn("text-[14px] font-semibold", f.follow_up_status === "overdue" && "text-raspberry-text")}
                >
                  {followUpLabel(f.days_away ?? 0)}
                </span>
                <div className="min-w-0">
                  {record ? (
                    <Link
                      to={record.to}
                      className="block leading-[1.3] font-medium underline-offset-2 hover:text-green-text hover:underline"
                    >
                      {f.description}
                    </Link>
                  ) : (
                    <p className="leading-[1.3] font-medium">{f.description}</p>
                  )}
                  <small className="text-[13.5px] text-soft">
                    {f.organization_name ?? f.deal?.name ?? f.contact?.name}
                  </small>
                </div>
                <button
                  type="button"
                  onClick={() => onDone(f)}
                  aria-label={`Mark done: ${f.description}`}
                  className="flex cursor-pointer items-center gap-[5px] rounded-full bg-light py-[7px] pr-3.5 pl-2.5 text-[13.5px] font-semibold hover:bg-green hover:text-midnight"
                >
                  <Check size={16} strokeWidth={1.8} aria-hidden />
                  Done
                </button>
              </li>
            );
          })}
        </ul>
      )}
      {more > 0 ? (
        <button
          type="button"
          onClick={() => setAll(true)}
          className="mt-2.5 cursor-pointer font-semibold text-green-text hover:underline"
        >
          Show {more} more
        </button>
      ) : null}
    </Panel>
  );
}

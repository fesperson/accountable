import { useState } from "react";
import { Link } from "react-router";
import { Check, Pencil, Plus, Trash2, Undo2 } from "lucide-react";
import { errorMessage } from "@/api/client";
import { useChangeActivity, useDeleteActivity, useStages, useTimeline } from "@/api/queries";
import type { Activity, TimelineEntry } from "@/api/types";
import { followUpLabel, formatDate, localDate, when } from "@/lib/format";
import { cn } from "@/lib/utils";
import { ActivityDialog } from "./ActivityDialog";
import { ActivityIcon, TYPE_NAMES } from "./ActivityIcon";
import { Panel } from "./Band";
import { ConfirmDelete } from "./ConfirmDelete";
import { Bone, LoadError } from "./States";
import { useToast } from "./Toast";
import { Button } from "./ui/button";

/** One timeline: entries newest first, with edit, delete and done on activities and nothing on stage changes. */
export function TimelineList({
  entries,
  today,
  showDeal,
  onEdit,
  onDelete,
  onToggleDone,
}: {
  entries: TimelineEntry[];
  today: string;
  showDeal?: boolean;
  onEdit: (activity: Activity) => void;
  onDelete: (activity: Activity) => void;
  onToggleDone: (activity: Activity) => void;
}) {
  return (
    <ol className="grid gap-[18px]" aria-label="Timeline">
      {entries.map((entry) =>
        entry.kind === "stage_change" ? (
          <li
            key={`s${entry.id}`}
            className="grid grid-cols-[38px_1fr] items-start gap-3.5"
            data-testid="timeline-entry"
            data-kind="stage_change"
          >
            <ActivityIcon type="stage" />
            <div className="pt-0.5">
              <p className="font-medium">{entry.text}</p>
              <p className="text-[13.5px] text-soft">
                Stage change · {when(entry.changed_at, today, true)}
                {showDeal ? (
                  <>
                    {" · "}
                    <Link to={`/deals/${entry.deal.id}`} className="text-green-text underline-offset-2 hover:underline">
                      {entry.deal.name}
                    </Link>
                  </>
                ) : null}
              </p>
            </div>
          </li>
        ) : (
          <li
            key={`a${entry.id}`}
            className="grid grid-cols-[38px_1fr_auto] items-start gap-3.5"
            data-testid="timeline-entry"
            data-kind="activity"
          >
            <ActivityIcon type={entry.type} />
            <div className="min-w-0 pt-0.5">
              <p className="font-medium break-words whitespace-pre-line">{entry.description}</p>
              <p className="text-[13.5px] text-soft">
                {TYPE_NAMES[entry.type]} · {when(entry.occurred_at, today, true)}
                {showDeal && entry.deal ? (
                  <>
                    {" · "}
                    <Link to={`/deals/${entry.deal.id}`} className="text-green-text underline-offset-2 hover:underline">
                      {entry.deal.name}
                    </Link>
                  </>
                ) : null}
              </p>
              {entry.follow_up_date ? (
                <p
                  className={cn(
                    "mt-1 text-[13.5px] font-semibold",
                    entry.follow_up_done
                      ? "text-green-text"
                      : entry.follow_up_status === "overdue"
                        ? "text-raspberry-dark"
                        : "text-ink",
                  )}
                >
                  {entry.follow_up_done ? (
                    <>
                      <Check size={14} className="mr-1 inline align-[-2px]" aria-hidden />
                      Follow-up done · {formatDate(entry.follow_up_date)}
                    </>
                  ) : (
                    <>
                      Follow up {formatDate(entry.follow_up_date)} · {followUpLabel(entry.days_away ?? 0)}
                    </>
                  )}
                </p>
              ) : null}
            </div>
            <div className="flex items-center gap-1">
              {entry.follow_up_date ? (
                entry.follow_up_done ? (
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => onToggleDone(entry)}
                    aria-label={`Mark not done: ${entry.description}`}
                  >
                    <Undo2 size={15} aria-hidden />
                    Not done
                  </Button>
                ) : (
                  <button
                    type="button"
                    onClick={() => onToggleDone(entry)}
                    aria-label={`Mark done: ${entry.description}`}
                    className="flex cursor-pointer items-center gap-[5px] rounded-full bg-light py-[7px] pr-3.5 pl-2.5 text-[13.5px] font-semibold hover:bg-green"
                  >
                    <Check size={16} aria-hidden />
                    Done
                  </button>
                )
              ) : null}
              <Button
                variant="ghost"
                size="icon"
                onClick={() => onEdit(entry)}
                aria-label={`Edit activity: ${entry.description}`}
                title="Edit"
              >
                <Pencil size={16} aria-hidden />
              </Button>
              <Button
                variant="ghost"
                size="icon"
                className="text-raspberry-dark hover:bg-[color-mix(in_srgb,var(--color-raspberry)_12%,white)]"
                onClick={() => onDelete(entry)}
                aria-label={`Delete activity: ${entry.description}`}
                title="Delete"
              >
                <Trash2 size={16} aria-hidden />
              </Button>
            </div>
          </li>
        ),
      )}
    </ol>
  );
}

/** The timeline panel on a contact's or deal's page, with the button to log an activity (A1 to A6). */
export function Timeline({ kind, id, name }: { kind: "contact" | "deal"; id: number; name: string }) {
  const timeline = useTimeline(kind, id);
  const stages = useStages();
  const today = stages.data?.today ?? localDate(new Date());
  const change = useChangeActivity();
  const remove = useDeleteActivity();
  const toast = useToast();
  const [editing, setEditing] = useState<Activity | "new" | null>(null);
  const [deleting, setDeleting] = useState<Activity | null>(null);
  const owner = kind === "contact" ? { contact_id: id } : { deal_id: id };

  const toggleDone = async (activity: Activity) => {
    try {
      await change.mutateAsync({ id: activity.id, body: { follow_up_done: !activity.follow_up_done } });
      toast(activity.follow_up_done ? "Follow-up marked not done" : "Follow-up marked done");
    } catch (error) {
      toast(errorMessage(error), "error");
    }
  };

  return (
    <Panel aria-labelledby="timeline-heading">
      <div className="mb-5 flex items-center justify-between gap-4">
        <div>
          <h2 id="timeline-heading" className="text-[21px] tracking-[-0.015em]">
            Timeline
          </h2>
          <p className="mt-0.5 text-soft">
            {kind === "contact"
              ? `Activities with ${name}, and the deals they're the main contact for`
              : "Activities and stage changes, newest first"}
          </p>
        </div>
        <Button onClick={() => setEditing("new")}>
          <Plus size={16} aria-hidden />
          Log activity
        </Button>
      </div>
      {timeline.isError ? (
        <LoadError error={timeline.error} onRetry={() => timeline.refetch()} />
      ) : !timeline.data ? (
        <div className="grid gap-4" aria-busy="true" aria-label="Loading">
          {[0, 1, 2].map((i) => (
            <div key={i} className="flex gap-3.5">
              <Bone className="h-[38px] w-[38px] rounded-full" />
              <div className="grid flex-1 gap-2">
                <Bone className="h-4 w-2/3" />
                <Bone className="h-3 w-1/3" />
              </div>
            </div>
          ))}
        </div>
      ) : timeline.data.length === 0 ? (
        <div className="py-8 text-center">
          <p className="font-serif text-[28px]">Nothing logged yet.</p>
          <p className="mt-1 text-soft">
            Log a note, call or email. Add a follow-up date for work still to do, and it shows on the dashboard.
          </p>
        </div>
      ) : (
        <TimelineList
          entries={timeline.data}
          today={today}
          showDeal={kind === "contact"}
          onEdit={setEditing}
          onDelete={setDeleting}
          onToggleDone={toggleDone}
        />
      )}
      <ActivityDialog
        open={editing !== null}
        onOpenChange={(open) => !open && setEditing(null)}
        owner={owner}
        activity={editing === "new" || editing === null ? undefined : editing}
      />
      {deleting ? (
        <ConfirmDelete
          open
          onOpenChange={(open) => !open && setDeleting(null)}
          title="Delete this activity?"
          description={`“${deleting.description.length > 80 ? deleting.description.slice(0, 80) + "…" : deleting.description}” will be deleted. This can't be undone.`}
          confirmLabel="Delete activity"
          onConfirm={async () => {
            await remove.mutateAsync(deleting.id);
            toast("Activity deleted");
          }}
        />
      ) : null}
    </Panel>
  );
}

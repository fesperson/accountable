import { useMemo, useRef } from "react";
import { DragDropContext, type DropResult } from "@hello-pangea/dnd";
import { useQueryClient } from "@tanstack/react-query";
import { keys } from "@/api/queries";
import type { Deal, Stage } from "@/api/types";
import { CloseDateDialog } from "@/components/CloseDateDialog";
import { isOpen, STAGES } from "@/lib/stages";
import { Column } from "./Column";
import { applyMove, useMoveDeal } from "./useMoveDeal";

/** A card dropped on Won or Lost, waiting for its actual close date (L7) */
export interface PendingClose {
  id: number;
  name: string;
  stage: "won" | "lost";
  beforeId: number | null;
}

/**
 * The deals as the board shows them: with a card waiting for its close date already in Won or Lost.
 * It's laid over the list rather than written into the cache, so a refresh while the date dialog is
 * open, such as when the window regains focus, can't send the card back (L8).
 */
export function withPending(deals: Deal[], pending: PendingClose | null, today: string): Deal[] {
  return pending ? applyMove(deals, pending.id, { stage: pending.stage, before_id: pending.beforeId, actual_close_date: today }) : deals;
}

/**
 * The six columns. @hello-pangea/dnd is used only in this folder, so it can be replaced (C9).
 * `deals` already includes the pending card, if any (see `withPending`).
 */
export function Board({
  deals,
  today,
  onAdd,
  pending,
  onPendingChange,
}: {
  deals: Deal[];
  today: string;
  onAdd: (stage: Stage) => void;
  pending: PendingClose | null;
  onPendingChange: (pending: PendingClose | null) => void;
}) {
  const client = useQueryClient();
  const move = useMoveDeal();

  // A column whose cards didn't change keeps the same list, so only the columns a move touched redraw (S2)
  const previousColumns = useRef<Record<Stage, Deal[]> | null>(null);
  const columns = useMemo(() => {
    const byStage = Object.fromEntries(STAGES.map((s) => [s, [] as Deal[]])) as Record<Stage, Deal[]>;
    for (const deal of deals) byStage[deal.stage].push(deal);
    for (const s of STAGES) {
      byStage[s].sort((a, b) => a.position - b.position || a.id - b.id);
      const before = previousColumns.current?.[s];
      if (before && before.length === byStage[s].length && before.every((d, i) => d === byStage[s][i])) byStage[s] = before;
    }
    previousColumns.current = byStage;
    return byStage;
  }, [deals]);

  const onDragEnd = (result: DropResult) => {
    const { destination, source, draggableId } = result;
    if (!destination) return;
    if (destination.droppableId === source.droppableId && destination.index === source.index) return;
    const id = Number(draggableId);
    const stage = destination.droppableId as Stage;
    const others = columns[stage].filter((d) => d.id !== id);
    const beforeId = others[destination.index]?.id ?? null;
    const deal = deals.find((d) => d.id === id);
    if (!deal) return;

    if (!isOpen(stage) && stage !== deal.stage) {
      // Won or Lost: the card lands at once, and the move is sent once the date is given (L7, L8)
      onPendingChange({ id, name: deal.name, stage: stage as "won" | "lost", beforeId });
      return;
    }
    move.mutate({ id, move: { stage, before_id: beforeId } });
  };

  return (
    <>
      <DragDropContext onDragEnd={onDragEnd}>
        <div className="grid h-full grid-cols-6 gap-3" data-testid="board">
          {STAGES.map((stage) => (
            <Column key={stage} stage={stage} deals={columns[stage]} onAdd={onAdd} />
          ))}
        </div>
      </DragDropContext>
      {pending ? (
        <CloseDateDialog
          open
          stage={pending.stage}
          dealName={pending.name}
          today={today}
          onConfirm={(date) => {
            const step = { stage: pending.stage, before_id: pending.beforeId, actual_close_date: date };
            // Into the cache before the overlay goes, so the card doesn't flick back for a moment
            const previous = client.getQueryData<Deal[]>(keys.deals);
            if (previous) client.setQueryData<Deal[]>(keys.deals, applyMove(previous, pending.id, step));
            move.mutate({ id: pending.id, move: step, restore: previous });
            onPendingChange(null);
          }}
          // Cancelling only drops the overlay, so the card is back where the latest list has it
          onCancel={() => onPendingChange(null)}
        />
      ) : null}
    </>
  );
}

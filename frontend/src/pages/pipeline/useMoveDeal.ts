// Moving a card: the board changes at once, moves are sent one at a time in order, and a failure
// puts the board back with the server's message (P3, P5).
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { errorMessage } from "@/api/client";
import { keys, moveDeal, refreshAll } from "@/api/queries";
import type { Deal, MoveInput } from "@/api/types";
import { isOpen, USUAL_PROBABILITY } from "@/lib/stages";
import { useToast } from "@/components/Toast";

export const MOVE_SCOPE = "move-deal";

/** The deal list after a move, as the backend will have it. */
export function applyMove(deals: Deal[], id: number, move: MoveInput): Deal[] {
  const moving = deals.find((d) => d.id === id);
  if (!moving) return deals;
  const changed = moving.stage !== move.stage;
  const updated: Deal = changed
    ? {
        ...moving,
        stage: move.stage,
        probability: USUAL_PROBABILITY[move.stage],
        actual_close_date: isOpen(move.stage) ? null : (move.actual_close_date ?? null),
        close_date: isOpen(move.stage) ? moving.expected_close_date : (move.actual_close_date ?? moving.close_date),
        is_late: isOpen(move.stage) ? moving.is_late : false,
      }
    : moving;
  // A reopened deal is shown as not late until the refresh brings the backend's answer
  if (changed && isOpen(move.stage) && !isOpen(moving.stage)) updated.is_late = false;

  const column = deals
    .filter((d) => d.stage === move.stage && d.id !== id)
    .sort((a, b) => a.position - b.position || a.id - b.id);
  const index =
    move.before_id === null
      ? column.length
      : Math.max(
          0,
          column.findIndex((d) => d.id === move.before_id),
        );
  column.splice(index === -1 ? column.length : index, 0, updated);
  const positions = new Map(column.map((d, i) => [d.id, i]));
  if (changed) {
    deals
      .filter((d) => d.stage === moving.stage && d.id !== id)
      .sort((a, b) => a.position - b.position || a.id - b.id)
      .forEach((d, i) => positions.set(d.id, i));
  }
  return deals.map((d) => {
    const base = d.id === id ? updated : d;
    const position = positions.get(d.id);
    return position === undefined || position === base.position ? base : { ...base, position };
  });
}

interface Variables {
  id: number;
  move: MoveInput;
  /** The list to put back on failure, when the board already changed before the request (Won and Lost) */
  restore?: Deal[];
}

export function useMoveDeal() {
  const client = useQueryClient();
  const toast = useToast();
  return useMutation({
    mutationKey: [MOVE_SCOPE],
    scope: { id: MOVE_SCOPE },
    mutationFn: ({ id, move }: Variables) => moveDeal(id, move),
    onMutate: async ({ id, move, restore }: Variables) => {
      await client.cancelQueries({ queryKey: keys.deals });
      const previous = restore ?? client.getQueryData<Deal[]>(keys.deals);
      client.setQueryData<Deal[]>(keys.deals, (old) => (old ? applyMove(old, id, move) : old));
      return { previous };
    },
    onError: (error, _vars, context) => {
      if (context?.previous) client.setQueryData(keys.deals, context.previous);
      toast(`The deal couldn't be moved. ${errorMessage(error)}`, "error");
    },
    onSettled: () => {
      // Refresh once the last queued move has finished, so cards don't jump back in between
      if (client.isMutating({ mutationKey: [MOVE_SCOPE] }) <= 1) return refreshAll(client);
    },
  });
}

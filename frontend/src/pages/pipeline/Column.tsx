import { memo } from "react";
import { Draggable, Droppable } from "@hello-pangea/dnd";
import { Plus } from "lucide-react";
import type { Deal, Stage } from "@/api/types";
import { columnFigures } from "@/lib/figures";
import { money, plural } from "@/lib/format";
import { STAGE_NAMES, STAGE_STYLE } from "@/lib/stages";
import { DealCard } from "./DealCard";

const Cards = memo(function Cards({ deals }: { deals: Deal[] }) {
  return deals.map((deal, index) => (
    <Draggable key={deal.id} draggableId={String(deal.id)} index={index}>
      {(provided, snapshot) => <DealCard deal={deal} provided={provided} snapshot={snapshot} />}
    </Draggable>
  ));
});

interface ColumnProps {
  stage: Stage;
  deals: Deal[];
  onAdd: (stage: Stage) => void;
}

/**
 * Tells `memo` when a column can stay as it is. The board makes new lists on every change, so the lists are
 * compared card by card, and only the columns a move touched redraw (S2).
 */
function sameColumn(before: ColumnProps, after: ColumnProps): boolean {
  return (
    before.stage === after.stage &&
    before.onAdd === after.onAdd &&
    before.deals.length === after.deals.length &&
    before.deals.every((deal, i) => deal === after.deals[i])
  );
}

/** One stage: a heading in its color with count, Total and Expected, an Add deal button, then the cards (P1, P4, P6). */
export const Column = memo(function Column({ stage, deals, onAdd }: ColumnProps) {
  const f = columnFigures(deals, stage);
  const style = STAGE_STYLE[stage];
  return (
    <section
      className="flex min-h-0 flex-col overflow-hidden rounded-[var(--radius-column)] bg-panel shadow-panel"
      aria-label={`${STAGE_NAMES[stage]}, ${plural(f.count, "deal")}`}
      data-testid={`column-${stage}`}
    >
      <div
        className="px-3.5 pt-3 pb-[11px]"
        style={{ background: style.head, color: style.onHead }}
        data-testid="column-heading"
      >
        <h2 className="flex items-baseline justify-between text-[16px]">
          {STAGE_NAMES[stage]}
          <span
            className="num text-[13.5px] font-medium"
            data-testid="column-count"
            aria-label={plural(f.count, "deal")}
          >
            {f.count}
          </span>
        </h2>
        <div className="mt-[7px] text-[13px] leading-[1.55]">
          <div className="flex justify-between">
            Total
            <span className="num font-semibold" data-testid="column-total">
              {money(f.totalCents)}
            </span>
          </div>
          <div className="flex justify-between">
            Expected
            <span className="num font-semibold" data-testid="column-expected">
              {money(f.expectedCents)}
            </span>
          </div>
        </div>
      </div>
      {/* The button's row and the list keep the same space on both sides, so the button and cards line up, centered */}
      <div className="thin-scroll overflow-hidden px-2 pt-2.5 [scrollbar-gutter:stable_both-edges]">
        <button
          type="button"
          onClick={() => onAdd(stage)}
          className="flex w-full cursor-pointer items-center justify-center gap-[5px] rounded-[var(--radius-button)] bg-add p-2 text-[13.5px] font-semibold hover:bg-green hover:text-midnight"
          aria-label={`Add deal to ${STAGE_NAMES[stage]}`}
          data-testid="add-deal"
        >
          <Plus size={16} aria-hidden />
          Add deal
        </button>
      </div>
      <Droppable droppableId={stage}>
        {(provided, snapshot) => (
          // Where scrollbars take up space, the list keeps room for its own on the right, and this wrapper keeps the
          // same on the left: `rtl` puts a scrollbar's space on that side. The list can't keep both itself, because
          // the drag library doesn't allow for space on the left. It would think the cards stick out of the column,
          // and the arrow keys wouldn't move a card to another one.
          <div
            className={`thin-scroll flex min-h-[60px] flex-1 overflow-hidden [direction:rtl] [scrollbar-gutter:stable] ${snapshot.isDraggingOver ? "bg-drop" : ""}`}
          >
            <div
              ref={provided.innerRef}
              {...provided.droppableProps}
              className="thin-scroll min-w-0 flex-1 overflow-y-auto px-2 pt-2.5 pb-1 [direction:ltr] [scrollbar-gutter:stable]"
              data-testid="column-list"
            >
              <Cards deals={deals} />
              {provided.placeholder}
            </div>
          </div>
        )}
      </Droppable>
    </section>
  );
}, sameColumn);

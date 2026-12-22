import { memo } from "react";
import { Link } from "react-router";
import type { DraggableProvided, DraggableStateSnapshot } from "@hello-pangea/dnd";
import type { Deal } from "@/api/types";
import { LateBadge } from "@/components/Badges";
import { formatDate, money } from "@/lib/format";
import { cn } from "@/lib/utils";

/**
 * The library animates a dropped card into place before it reports the drop. A short animation keeps
 * the result within 100 milliseconds of letting go (S2). It can't be zero: the library waits for the
 * transition to end.
 */
function dropStyle(style: DraggableProvided["draggableProps"]["style"], snapshot: DraggableStateSnapshot) {
  if (!snapshot.isDropAnimating || !style) return style;
  return { ...style, transitionDuration: "0.02s" };
}

/** A deal on the board: name, organization, value, probability, close date and the Late badge (P2). Clicking opens the deal. */
export const DealCard = memo(function DealCard({
  deal,
  provided,
  snapshot,
}: {
  deal: Deal;
  provided: DraggableProvided;
  snapshot: DraggableStateSnapshot;
}) {
  return (
    <Link
      to={`/deals/${deal.id}`}
      ref={provided.innerRef}
      {...provided.draggableProps}
      {...provided.dragHandleProps}
      data-testid="deal-card"
      data-deal-id={deal.id}
      aria-label={`${deal.name}, ${deal.organization_name ?? "no organization"}, ${money(deal.value_cents)}, ${deal.probability}%, ${formatDate(deal.close_date)}${deal.is_late ? ", late" : ""}`}
      className={cn(
        "mb-2 block cursor-grab rounded-[var(--radius-card)] bg-light p-3 select-none active:cursor-grabbing",
        snapshot.isDragging && "shadow-dialog ring-2 ring-midnight/10",
      )}
      style={dropStyle(provided.draggableProps.style, snapshot)}
    >
      <h3 className="text-[14.5px] leading-[1.25] font-semibold">{deal.name}</h3>
      <p className="mt-0.5 mb-2.5 text-[13px] leading-[1.3] text-soft">{deal.organization_name ?? "No organization"}</p>
      <div className="num flex min-h-5 items-center justify-between text-[12.5px] text-soft">
        <b className="text-[15px] font-semibold tracking-[-0.03em] text-ink">{money(deal.value_cents)}</b>
        <span>{deal.probability}%</span>
      </div>
      <div className="num flex min-h-5 items-center justify-between text-[12.5px] text-soft">
        <span className={cn(deal.is_late && "text-raspberry-dark")}>{formatDate(deal.close_date)}</span>
        {deal.is_late ? <LateBadge /> : null}
      </div>
    </Link>
  );
});

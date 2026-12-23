import { useMemo, useState } from "react";
import { useDeals, useStages } from "@/api/queries";
import type { Stage } from "@/api/types";
import { Band, BandFigure, BandTitle, usePageTitle } from "@/components/Band";
import { BandBone, Bone, LoadError } from "@/components/States";
import { boardFigures } from "@/lib/figures";
import { localDate, money } from "@/lib/format";
import { STAGES } from "@/lib/stages";
import { DealDialog } from "../deals/DealDialog";
import { Board, type PendingClose, withPending } from "./Board";

export function PipelinePage() {
  usePageTitle("Pipeline");
  const deals = useDeals();
  const stages = useStages();
  const [adding, setAdding] = useState<Stage | null>(null);
  const [pending, setPending] = useState<PendingClose | null>(null);
  const today = stages.data?.today ?? localDate(new Date());
  // A card waiting for its close date counts where it was dropped, in the columns and the band (P5)
  const shown = useMemo(
    () => (deals.data ? withPending(deals.data, pending, today) : undefined),
    [deals.data, pending, today],
  );
  const top = shown ? boardFigures(shown) : null;

  return (
    <div className="flex h-screen flex-col bg-page">
      <Band tight>
        <div className="flex items-end gap-12 pt-1 pb-[26px]">
          <BandTitle className="mr-auto">Pipeline</BandTitle>
          {top ? (
            <>
              <BandFigure label="Open pipeline" value={money(top.totalCents)} testId="open-pipeline" />
              <BandFigure label="Expected revenue" value={money(top.expectedCents)} testId="expected-revenue" />
            </>
          ) : (
            <>
              <BandBone className="h-14 w-44" />
              <BandBone className="h-14 w-44" />
            </>
          )}
        </div>
      </Band>
      <main className="min-h-0 flex-1 px-6 pt-[18px] pb-[18px]">
        {deals.isError ? (
          <LoadError error={deals.error} onRetry={() => deals.refetch()} />
        ) : shown ? (
          <Board deals={shown} today={today} onAdd={setAdding} pending={pending} onPendingChange={setPending} />
        ) : (
          <div className="grid h-full grid-cols-6 gap-3" aria-busy="true" aria-label="Loading">
            {STAGES.map((s) => (
              <div key={s} className="rounded-[var(--radius-column)] bg-white p-3 shadow-panel">
                <Bone className="mb-4 h-16 w-full" />
                {[0, 1, 2].map((i) => (
                  <Bone key={i} className="mb-2 h-24 w-full" />
                ))}
              </div>
            ))}
          </div>
        )}
      </main>
      {adding ? <DealDialog open onOpenChange={(open) => !open && setAdding(null)} stage={adding} /> : null}
    </div>
  );
}

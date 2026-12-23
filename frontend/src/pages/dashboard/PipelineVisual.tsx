import type { StageFigure } from "@/api/types";
import { Panel } from "@/components/Band";
import { money } from "@/lib/format";
import { STAGE_STYLE } from "@/lib/stages";
import { useHoverTip } from "./HoverTip";

/** Each open stage's share of the open pipeline, with its total and expected revenue (D3). */
export function PipelineVisual({
  stages,
  total,
  expected,
  count,
}: {
  stages: StageFigure[];
  total: number;
  expected: number;
  count: number;
}) {
  const { bind, node } = useHoverTip();
  return (
    <Panel aria-labelledby="pipeline-visual">
      <h2 id="pipeline-visual" className="text-[21px] tracking-[-0.015em]">
        Open pipeline
      </h2>
      <p className="mt-[3px] text-soft">Each stage's share of the total value</p>
      <div className="mt-6 mb-5 flex h-7 gap-0.5" aria-hidden>
        {total > 0 ? (
          stages
            .filter((s) => s.value_cents > 0)
            .map((s) => (
              <i
                key={s.stage}
                className="rounded-[4px]"
                style={{ flex: s.value_cents, background: STAGE_STYLE[s.stage].fill }}
                {...bind(s.name, money(s.value_cents))}
              />
            ))
        ) : (
          <i className="flex-1 rounded-[4px] bg-light" />
        )}
      </div>
      <table className="w-full border-collapse" data-testid="pipeline-table">
        <thead>
          <tr className="text-[13.5px] text-soft">
            <th className="px-px pt-px pb-1.5 text-left font-medium">Stage</th>
            <th className="px-px pt-px pb-1.5 text-right font-medium">Deals</th>
            <th className="px-px pt-px pb-1.5 text-right font-medium">Total value</th>
            <th className="px-px pt-px pb-1.5 text-right font-medium">Expected</th>
          </tr>
        </thead>
        <tbody>
          {stages.map((s) => (
            <tr key={s.stage}>
              <td className="py-[9px] font-semibold">
                <i
                  className="mr-2.5 inline-block h-3.5 w-3.5 rounded-[4px] align-[-2px]"
                  style={{ background: STAGE_STYLE[s.stage].fill }}
                  aria-hidden
                />
                {s.name}
              </td>
              <td className="num py-[9px] text-right">{s.count}</td>
              <td className="num py-[9px] text-right">{money(s.value_cents)}</td>
              <td className="num py-[9px] text-right">{money(s.expected_cents)}</td>
            </tr>
          ))}
        </tbody>
        <tfoot>
          <tr className="font-bold">
            <td className="pt-3.5 pb-[9px] font-semibold">All open</td>
            <td className="num pt-3.5 pb-[9px] text-right">{count}</td>
            <td className="num pt-3.5 pb-[9px] text-right">{money(total)}</td>
            <td className="num pt-3.5 pb-[9px] text-right">{money(expected)}</td>
          </tr>
        </tfoot>
      </table>
      {node}
    </Panel>
  );
}

import type { FunnelFigure } from "@/api/types";
import { Panel } from "@/components/Band";
import { money, plural } from "@/lib/format";
import { STAGE_STYLE } from "@/lib/stages";
import { useHoverTip } from "./HoverTip";

const ROW = 54;

/** The value of deals that reached each stage, from New to Won (D4). */
export function Funnel({ funnel }: { funnel: FunnelFigure[] }) {
  const { bind, node } = useHoverTip();
  const top = funnel[0]?.value_cents ?? 0;
  const widths = funnel.map((s) => (top > 0 ? Math.max(4, (100 * s.value_cents) / top) : 0));
  return (
    <Panel aria-labelledby="funnel-heading">
      <h2 id="funnel-heading" className="text-[21px] tracking-[-0.015em]">
        Sales funnel
      </h2>
      <p className="mt-[3px] text-soft">Value of deals that reached each stage</p>
      <div className="mt-[22px] grid grid-cols-[110px_1fr_118px] items-center" data-testid="funnel">
        <div className="grid auto-rows-[54px] items-center">
          {funnel.map((s) => (
            <div key={s.stage} className="font-semibold">
              {s.name}
              <small className="block text-[13px] leading-[normal] font-normal text-soft">
                {plural(s.count, "deal")}
              </small>
            </div>
          ))}
        </div>
        <svg
          viewBox={`0 0 100 ${ROW * funnel.length}`}
          preserveAspectRatio="none"
          width="100%"
          height={ROW * funnel.length}
          role="img"
          aria-label={`Sales funnel: ${funnel.map((s) => `${s.name} ${money(s.value_cents)}`).join(", ")}`}
        >
          {top > 0 ? (
            funnel.map((s, i) => {
              const a = widths[i];
              const b = widths[i + 1] ?? a;
              return (
                <path
                  key={s.stage}
                  d={`M${50 - a / 2},${i * ROW + 1}H${50 + a / 2}L${50 + b / 2},${i * ROW + ROW - 1}H${50 - b / 2}Z`}
                  fill={STAGE_STYLE[s.stage].fill}
                  {...bind(s.name, `${money(s.value_cents)} · ${plural(s.count, "deal")}`)}
                />
              );
            })
          ) : (
            <path d={`M0,1H100L70,${ROW * funnel.length - 1}H30Z`} fill="var(--color-light)" />
          )}
        </svg>
        <div className="grid auto-rows-[54px] items-center">
          {funnel.map((s) => (
            <div key={s.stage} className="num text-right font-semibold">
              {money(s.value_cents)}
            </div>
          ))}
        </div>
      </div>
      {node}
    </Panel>
  );
}

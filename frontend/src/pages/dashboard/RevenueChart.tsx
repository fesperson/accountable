import { Area, CartesianGrid, ComposedChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import type { MonthFigure } from "@/api/types";
import { money, moneyShort } from "@/lib/format";
import { BAND_CHART_MARGIN, moneyTicks } from "./chartScale";
import { ChartTooltip } from "./ChartTooltip";

const GREEN = "var(--color-green)";

/**
 * Revenue won in each of the last 12 months: a thick Sea Green line over a faint flat fill, on Midnight,
 * with the best month and this month marked and labelled (D2, spec section 4).
 */
export function RevenueChart({ months, year }: { months: MonthFigure[]; year: (m: MonthFigure) => string }) {
  const ticks = moneyTicks(Math.max(...months.map((m) => m.revenue_cents)));
  const best = months.reduce((b, m, i) => (m.revenue_cents > months[b].revenue_cents ? i : b), 0);
  const last = months.length - 1;
  const hasRevenue = months.some((m) => m.revenue_cents > 0);

  return (
    <div
      className="h-[262px]"
      role="img"
      aria-label={`Revenue won in each of the last 12 months. ${months.map((m) => `${m.label}: ${money(m.revenue_cents)}`).join(", ")}`}
    >
      <ResponsiveContainer width="100%" height="100%">
        <ComposedChart data={months} margin={{ top: 30, right: BAND_CHART_MARGIN.right, bottom: 8, left: 0 }}>
          <CartesianGrid vertical={false} stroke="var(--color-grid)" />
          <XAxis dataKey="label" scale="band" hide />
          <YAxis
            width={BAND_CHART_MARGIN.left}
            ticks={ticks}
            domain={[0, ticks[ticks.length - 1]]}
            tickFormatter={moneyShort}
            interval={0}
            axisLine={false}
            tickLine={false}
            tick={{ fill: "var(--color-mist)", fontSize: 11.5, fontFamily: "var(--font-mono)" }}
            tickSize={0}
            tickMargin={10}
          />
          <Tooltip
            content={<ChartTooltip format={(m) => money(m.revenue_cents)} year={year} />}
            cursor={{ stroke: "var(--color-chart-hover-line)" }}
            isAnimationActive={false}
          />
          <Area
            type="linear"
            dataKey="revenue_cents"
            stroke={GREEN}
            strokeWidth={3}
            fill={GREEN}
            fillOpacity={0.14}
            isAnimationActive={false}
            activeDot={{ r: 5.5, fill: GREEN, stroke: "var(--color-midnight)", strokeWidth: 2 }}
            dot={(props: { cx?: number; cy?: number; index?: number }) => {
              const { cx = 0, cy = 0, index = -1 } = props;
              if (!hasRevenue || (index !== best && index !== last)) return <g key={`dot-${index}`} />;
              const value = money(months[index].revenue_cents);
              return (
                <g key={`dot-${index}`}>
                  <circle cx={cx} cy={cy} r={5.5} fill={GREEN} stroke="var(--color-midnight)" strokeWidth={2} />
                  {index === best ? (
                    <text
                      x={cx}
                      y={cy - 13}
                      textAnchor="middle"
                      fontSize={13}
                      fontWeight={600}
                      fill="var(--color-white)"
                      fontFamily="var(--font-mono)"
                    >
                      {value}
                    </text>
                  ) : null}
                  {index === last && index !== best ? (
                    <text
                      x={cx + 14}
                      y={cy + 5}
                      fontSize={13}
                      fontWeight={600}
                      fill="var(--color-white)"
                      fontFamily="var(--font-mono)"
                    >
                      {value}
                    </text>
                  ) : null}
                </g>
              );
            }}
          />
        </ComposedChart>
      </ResponsiveContainer>
    </div>
  );
}

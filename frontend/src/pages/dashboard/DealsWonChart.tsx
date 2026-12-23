import { Bar, BarChart, LabelList, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import type { MonthFigure } from "@/api/types";
import { plural } from "@/lib/format";
import { BAND_CHART_MARGIN } from "./chartScale";
import { ChartTooltip } from "./ChartTooltip";

/** Deals won in each of the last 12 months: Sea Mist bars with the count above each (D2). */
export function DealsWonChart({ months, year }: { months: MonthFigure[]; year: (m: MonthFigure) => string }) {
  const max = Math.max(5, ...months.map((m) => m.count));
  return (
    <div
      className="h-[128px]"
      role="img"
      aria-label={`Deals won in each of the last 12 months. ${months.map((m) => `${m.label}: ${m.count}`).join(", ")}`}
    >
      <ResponsiveContainer width="100%" height="100%">
        <BarChart
          data={months}
          margin={{ top: 22, right: BAND_CHART_MARGIN.right, bottom: 0, left: BAND_CHART_MARGIN.left }}
          barCategoryGap="19%"
        >
          <XAxis
            dataKey="label"
            axisLine={false}
            tickLine={false}
            interval={0}
            tick={{ fill: "var(--color-mist)", fontSize: 11.5, fontFamily: "var(--font-mono)" }}
            height={26}
            tickMargin={6}
          />
          <YAxis hide domain={[0, max]} />
          <ReferenceLine y={0} stroke="var(--color-chart-axis)" />
          <Tooltip
            content={<ChartTooltip format={(m) => `${plural(m.count, "deal")} won`} year={year} />}
            cursor={{ fill: "var(--color-chart-hover-bar)" }}
            isAnimationActive={false}
          />
          <Bar dataKey="count" fill="var(--color-mist)" radius={[4, 4, 0, 0]} maxBarSize={24} isAnimationActive={false}>
            <LabelList
              dataKey="count"
              position="top"
              offset={7}
              fill="var(--color-white)"
              fontSize={12}
              fontWeight={600}
              fontFamily="var(--font-mono)"
            />
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

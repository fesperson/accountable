import type { MonthFigure } from "@/api/types";

/** The figures shown when hovering over a month. */
export function ChartTooltip({
  active,
  payload,
  format,
  year,
}: {
  active?: boolean;
  payload?: { payload: MonthFigure }[];
  format: (m: MonthFigure) => string;
  year: (m: MonthFigure) => string;
}) {
  if (!active || !payload?.length) return null;
  const month = payload[0].payload;
  return (
    <div className="rounded-lg bg-midnight px-[11px] py-2 text-[13px] leading-[1.4] whitespace-nowrap text-white shadow-[0_0_0_2px_#fff]">
      {month.label} {year(month)}
      <b className="num block font-semibold">{format(month)}</b>
    </div>
  );
}

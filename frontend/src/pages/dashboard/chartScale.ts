/** A round step for a money axis, so it has at most four lines above zero (values in cents). */
export function moneyTicks(maxCents: number): number[] {
  const steps = [
    5_000_000, 10_000_000, 25_000_000, 50_000_000, 100_000_000, 250_000_000, 500_000_000, 1_000_000_000, 2_500_000_000,
    5_000_000_000,
  ];
  const step =
    steps.find((s) => maxCents <= s * 3) ??
    steps[steps.length - 1] * Math.ceil(maxCents / (steps[steps.length - 1] * 3));
  const top = Math.max(step, Math.ceil(maxCents / step) * step);
  const ticks: number[] = [];
  for (let t = 0; t <= top; t += step) ticks.push(t);
  return ticks;
}

/** The axis margins both band charts share, so their months line up. */
export const BAND_CHART_MARGIN = { left: 48, right: 84 };

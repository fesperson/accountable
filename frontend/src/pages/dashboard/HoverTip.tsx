import { useState, type ReactNode } from "react";

interface Tip {
  x: number;
  y: number;
  title: string;
  value: string;
}

/** Hovering over a shape in the pipeline visual or the funnel shows its exact figures. */
export function useHoverTip() {
  const [tip, setTip] = useState<Tip | null>(null);
  const bind = (title: string, value: string) => ({
    onPointerMove: (e: React.PointerEvent) => setTip({ x: e.clientX, y: e.clientY, title, value }),
    onPointerLeave: () => setTip(null),
  });
  const node: ReactNode = tip ? (
    <div
      className="pointer-events-none fixed z-30 rounded-lg bg-midnight px-[11px] py-2 text-[13px] leading-[1.4] whitespace-nowrap text-white shadow-[0_0_0_2px_#fff]"
      style={{ left: Math.min(tip.x + 14, window.innerWidth - 180), top: Math.max(8, tip.y - 56) }}
      role="tooltip"
    >
      {tip.title}
      <b className="num block font-semibold">{tip.value}</b>
    </div>
  ) : null;
  return { bind, node };
}

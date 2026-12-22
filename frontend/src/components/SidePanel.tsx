import type { ReactNode } from "react";
import { Panel } from "./Band";

/** The narrow column's panels on a record page: a heading and label–value rows. */
export function SidePanel({ title, children, action }: { title: string; children: ReactNode; action?: ReactNode }) {
  return (
    <Panel className="px-7 py-6">
      <div className="mb-3 flex items-center justify-between gap-3">
        <h2 className="text-[18px] tracking-[-0.01em]">{title}</h2>
        {action}
      </div>
      {children}
    </Panel>
  );
}

export function Facts({ rows }: { rows: { label: string; value: ReactNode }[] }) {
  return (
    <dl className="grid grid-cols-[136px_minmax(0,1fr)] gap-x-4 gap-y-2.5 text-[14.5px]">
      {rows.map((r) => (
        <div key={r.label} className="contents">
          <dt className="text-soft">{r.label}</dt>
          <dd className="min-w-0 break-words">{r.value}</dd>
        </div>
      ))}
    </dl>
  );
}

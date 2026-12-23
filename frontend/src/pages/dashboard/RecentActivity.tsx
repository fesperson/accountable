import { Link } from "react-router";
import type { RecentEntry } from "@/api/types";
import { ActivityIcon } from "@/components/ActivityIcon";
import { Panel } from "@/components/Band";
import { when } from "@/lib/format";

/** The latest 10 activities and stage changes, each linked to its contact or deal (D5). */
export function RecentActivity({ recent, today }: { recent: RecentEntry[]; today: string }) {
  return (
    <Panel aria-labelledby="recent-heading">
      <h2 id="recent-heading" className="text-[21px] tracking-[-0.015em]">
        Recent activity
      </h2>
      {recent.length === 0 ? (
        <p className="mt-4 text-soft">Nothing yet. Notes, calls, emails and stage changes show here as they happen.</p>
      ) : (
        <ul className="mt-4 grid gap-[17px]" data-testid="recent-activity">
          {recent.map((r) => {
            const record = r.deal
              ? { to: `/deals/${r.deal.id}`, name: r.deal.name }
              : r.contact
                ? { to: `/contacts/${r.contact.id}`, name: r.contact.name }
                : null;
            const label = when(r.at, today, false);
            const time =
              label.startsWith("Today") || label.startsWith("Yesterday")
                ? label.charAt(0).toLowerCase() + label.slice(1)
                : label;
            return (
              <li key={`${r.kind}-${r.id}`}>
                <Link
                  to={record?.to ?? "/"}
                  className="group grid grid-cols-[38px_1fr] items-center gap-3.5 rounded-lg text-[13.5px] leading-[1.35] text-soft"
                >
                  <ActivityIcon type={r.type} />
                  <span className="min-w-0">
                    <span className="block truncate text-[15px] font-medium text-ink group-hover:text-green-text group-hover:underline">
                      {r.text}
                    </span>
                    {record?.name}, {time}
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </Panel>
  );
}

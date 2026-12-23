import type { ReactNode } from "react";
import { Link } from "react-router";
import { Pencil, Trash2 } from "lucide-react";
import { BandTitle } from "./Band";
import { Button } from "./ui/button";

/** A record page's band: the section it belongs to, the name, the main facts and the edit and delete buttons. */
export function RecordBand({
  section,
  sectionTo,
  name,
  facts,
  onEdit,
  onDelete,
  noun,
  extra,
}: {
  section: string;
  sectionTo: string;
  name: string;
  facts: { label: string; value: ReactNode }[];
  onEdit: () => void;
  onDelete: () => void;
  noun: string;
  extra?: ReactNode;
}) {
  return (
    <div className="pt-1 pb-8">
      <Link to={sectionTo} className="text-[14px] font-medium text-mist hover:text-white">
        {section}
      </Link>
      <div className="mt-2 flex items-end justify-between gap-6">
        <BandTitle className="min-w-0 break-words">{name}</BandTitle>
        <div className="flex shrink-0 gap-2">
          {extra}
          <Button variant="band" onClick={onEdit}>
            <Pencil size={16} aria-hidden />
            Edit {noun}
          </Button>
          <Button variant="danger" onClick={onDelete}>
            <Trash2 size={16} aria-hidden />
            Delete {noun}
          </Button>
        </div>
      </div>
      <dl className="mt-6 flex flex-wrap gap-x-11 gap-y-4">
        {facts.map((f) => (
          <div key={f.label}>
            <dt className="text-[13.5px] font-medium text-mist">{f.label}</dt>
            <dd className="mt-0.5 flex min-h-[30px] items-center font-medium text-white">{f.value}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

/** A table screen's band: the title and its add button. */
export function TableBand({ title, action }: { title: string; action: ReactNode }) {
  return (
    <div className="flex items-end justify-between pt-1 pb-8">
      <BandTitle>{title}</BandTitle>
      {action}
    </div>
  );
}

/** A website, as a link only if it's http or https (spec section 8). */
export function WebsiteLink({ url, className }: { url: string | null; className?: string }) {
  if (!url) return null;
  const safe = /^https?:\/\//i.test(url);
  const label = url.replace(/^https?:\/\//i, "").replace(/\/$/, "");
  return safe ? (
    <a
      href={url}
      target="_blank"
      rel="noopener noreferrer"
      className={className ?? "underline-offset-2 hover:underline"}
    >
      {label}
    </a>
  ) : (
    <span>{label}</span>
  );
}

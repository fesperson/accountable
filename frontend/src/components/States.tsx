import type { ReactNode } from "react";
import { Link } from "react-router";
import { RotateCw } from "lucide-react";
import { errorMessage } from "@/api/client";
import { Button } from "./ui/button";
import { Panel } from "./Band";
import { cn } from "@/lib/utils";

/** A grey shape standing in for content while it loads. */
export function Bone({ className }: { className?: string }) {
  return (
    <div className={cn("rounded-md bg-light animate-[pulse-soft_1.4s_ease-in-out_infinite]", className)} aria-hidden />
  );
}

export function BandBone({ className }: { className?: string }) {
  return (
    <div
      className={cn("rounded-md bg-white/10 animate-[pulse-soft_1.4s_ease-in-out_infinite]", className)}
      aria-hidden
    />
  );
}

export function LoadingTable() {
  return (
    <Panel aria-busy="true" aria-label="Loading">
      <Bone className="mb-6 h-10 w-80" />
      {Array.from({ length: 10 }, (_, i) => (
        <div key={i} className="flex gap-6 border-t border-light py-3.5">
          <Bone className="h-4 w-56" />
          <Bone className="h-4 w-40" />
          <Bone className="h-4 w-32" />
          <Bone className="ml-auto h-4 w-20" />
        </div>
      ))}
    </Panel>
  );
}

export function LoadingRecord() {
  return (
    <div className="grid grid-cols-[minmax(0,1fr)_380px] gap-[22px]" aria-busy="true" aria-label="Loading">
      <Panel>
        <Bone className="mb-6 h-6 w-40" />
        {Array.from({ length: 5 }, (_, i) => (
          <div key={i} className="flex gap-4 py-3">
            <Bone className="h-10 w-10 rounded-full" />
            <div className="grid flex-1 gap-2">
              <Bone className="h-4 w-3/4" />
              <Bone className="h-3 w-1/3" />
            </div>
          </div>
        ))}
      </Panel>
      <Panel>
        <Bone className="mb-6 h-6 w-32" />
        <Bone className="mb-3 h-4 w-full" />
        <Bone className="mb-3 h-4 w-5/6" />
        <Bone className="h-4 w-2/3" />
      </Panel>
    </div>
  );
}

/** The message for when the server can't be reached, with "Try again". */
export function LoadError({ error, onRetry }: { error: unknown; onRetry: () => void }) {
  return (
    <Panel className="mx-auto max-w-[620px] text-center" role="alert">
      <h2 className="text-[21px]">This couldn't be loaded</h2>
      <p className="mt-2 text-soft">{errorMessage(error)}</p>
      <Button className="mt-5" onClick={onRetry}>
        <RotateCw size={16} aria-hidden />
        Try again
      </Button>
    </Panel>
  );
}

export function EmptyState({ title, text, action }: { title: string; text: ReactNode; action?: ReactNode }) {
  return (
    <div className="mx-auto max-w-[520px] py-14 text-center">
      <p className="font-serif text-[34px] leading-tight">{title}</p>
      <p className="mt-3 text-soft">{text}</p>
      {action ? <div className="mt-6 flex justify-center">{action}</div> : null}
    </div>
  );
}

export function NotFound({ what, back, backLabel }: { what: string; back: string; backLabel: string }) {
  return (
    <Panel className="mx-auto max-w-[620px] text-center">
      <p className="font-serif text-[34px] leading-tight">That {what} wasn't found.</p>
      <p className="mt-2 text-soft">It may have been deleted, or the address is wrong.</p>
      <Button asChild className="mt-6">
        <Link to={back}>{backLabel}</Link>
      </Button>
    </Panel>
  );
}

import type { ReactNode } from "react";
import type { UseQueryResult } from "@tanstack/react-query";
import { ApiError } from "@/api/client";
import { Page } from "./Band";
import { BandBone, LoadError, LoadingRecord, NotFound } from "./States";

/** The loading, not found and "Try again" states that every record page shares. */
export function RecordPage<T>({
  query,
  what,
  back,
  backLabel,
  children,
}: {
  query: UseQueryResult<T>;
  what: string;
  back: string;
  backLabel: string;
  children: (data: T) => ReactNode;
}) {
  if (query.data) return <>{children(query.data)}</>;
  const missing = query.error instanceof ApiError && query.error.status === 404;
  const loading = !query.isError;
  return (
    <Page
      title={missing ? "Not found" : loading ? "" : "Can't load"}
      band={
        <div className="pt-1 pb-8">
          {loading ? (
            <>
              <BandBone className="h-4 w-24" />
              <BandBone className="mt-3 h-12 w-[420px]" />
              <BandBone className="mt-6 h-9 w-[560px]" />
            </>
          ) : (
            <div className="h-12" />
          )}
        </div>
      }
    >
      {missing ? (
        <NotFound what={what} back={back} backLabel={backLabel} />
      ) : query.isError ? (
        <LoadError error={query.error} onRetry={() => query.refetch()} />
      ) : (
        <LoadingRecord />
      )}
    </Page>
  );
}

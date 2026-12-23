import { useCallback, useState } from "react";
import { Link } from "react-router";
import { Plus } from "lucide-react";
import { useDeals, useDeleteDeal } from "@/api/queries";
import type { Deal } from "@/api/types";
import { LateBadge, StageBadge } from "@/components/Badges";
import { Page, Panel } from "@/components/Band";
import { ConfirmDelete } from "@/components/ConfirmDelete";
import { DataTable, type Column } from "@/components/DataTable";
import { TableBand } from "@/components/RecordBand";
import { LoadError, LoadingTable } from "@/components/States";
import { useToast } from "@/components/Toast";
import { Button } from "@/components/ui/button";
import { formatDate, money } from "@/lib/format";
import { dealDeleteText } from "../organizations/deleteText";
import { DealDialog } from "./DealDialog";

const link = "underline-offset-2 hover:text-green-text hover:underline";
const COLUMNS: Column<Deal>[] = [
  { id: "name", header: "Name", value: (d) => d.name },
  {
    id: "organization",
    header: "Organization",
    value: (d) => d.organization_name,
    cell: (d) =>
      d.organization_id ? (
        <Link to={`/organizations/${d.organization_id}`} className={link}>
          {d.organization_name}
        </Link>
      ) : (
        <span className="text-soft">None</span>
      ),
  },
  {
    id: "contact",
    header: "Main contact",
    value: (d) => d.main_contact_name,
    cell: (d) =>
      d.main_contact_id ? (
        <Link to={`/contacts/${d.main_contact_id}`} className={link}>
          {d.main_contact_name}
        </Link>
      ) : (
        <span className="text-soft">None</span>
      ),
  },
  { id: "stage", header: "Stage", value: (d) => d.stage, kind: "stage", cell: (d) => <StageBadge stage={d.stage} /> },
  {
    id: "value",
    header: "Value",
    value: (d) => d.value_cents,
    kind: "number",
    align: "right",
    cell: (d) => money(d.value_cents),
  },
  {
    id: "probability",
    header: "Probability",
    value: (d) => d.probability,
    kind: "number",
    align: "right",
    cell: (d) => `${d.probability}%`,
  },
  {
    id: "close_date",
    header: "Close date",
    value: (d) => d.close_date,
    kind: "date",
    align: "right",
    className: "whitespace-nowrap",
    cell: (d) => (
      <span className={`inline-flex items-center gap-2 ${d.is_late ? "text-raspberry-text" : ""}`}>
        {d.is_late ? <LateBadge /> : null}
        {formatDate(d.close_date)}
      </span>
    ),
  },
];
const searchable = (d: Deal) => [d.name, d.organization_name, d.main_contact_name];
const rowLink = (d: Deal) => `/deals/${d.id}`;
const nameOf = (d: Deal) => d.name;

export function DealsPage() {
  const deals = useDeals();
  const remove = useDeleteDeal();
  const toast = useToast();
  const [editing, setEditing] = useState<Deal | "new" | null>(null);
  const [deleting, setDeleting] = useState<Deal | null>(null);
  const onEdit = useCallback((d: Deal) => setEditing(d), []);
  const onDelete = useCallback((d: Deal) => setDeleting(d), []);
  const onAdd = useCallback(() => setEditing("new"), []);

  return (
    <Page
      title="Deals"
      band={
        <TableBand
          title="Deals"
          action={
            <Button onClick={onAdd}>
              <Plus size={16} aria-hidden />
              Add deal
            </Button>
          }
        />
      }
    >
      {deals.isError ? (
        <LoadError error={deals.error} onRetry={() => deals.refetch()} />
      ) : !deals.data ? (
        <LoadingTable />
      ) : (
        <Panel>
          <DataTable
            rows={deals.data}
            columns={COLUMNS}
            searchable={searchable}
            rowLink={rowLink}
            nameOf={nameOf}
            onEdit={onEdit}
            onDelete={onDelete}
            noun={{ one: "deal", many: "deals" }}
            emptyTitle="Your deals go here."
            emptyText="Add the sales you're working on, with their value and stage. They show on the pipeline too."
            addLabel="Add your first deal"
            onAdd={onAdd}
          />
        </Panel>
      )}
      {editing ? (
        <DealDialog
          open
          onOpenChange={(open) => !open && setEditing(null)}
          deal={editing === "new" ? undefined : editing}
        />
      ) : null}
      {deleting ? (
        <ConfirmDelete
          open
          onOpenChange={(open) => !open && setDeleting(null)}
          title={`Delete ${deleting.name}?`}
          description={dealDeleteText(deleting)}
          confirmLabel="Delete deal"
          onConfirm={async () => {
            await remove.mutateAsync(deleting.id);
            toast("Deal deleted");
          }}
        />
      ) : null}
    </Page>
  );
}

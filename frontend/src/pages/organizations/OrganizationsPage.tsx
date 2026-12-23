import { useCallback, useEffect, useState } from "react";
import { useSearchParams } from "react-router";
import { Plus } from "lucide-react";
import { useDeleteOrganization, useOrganizations } from "@/api/queries";
import type { Organization } from "@/api/types";
import { Page, Panel } from "@/components/Band";
import { ConfirmDelete } from "@/components/ConfirmDelete";
import { DataTable, type Column } from "@/components/DataTable";
import { TableBand, WebsiteLink } from "@/components/RecordBand";
import { LoadError, LoadingTable } from "@/components/States";
import { useToast } from "@/components/Toast";
import { Button } from "@/components/ui/button";
import { OrganizationDialog } from "./OrganizationDialog";
import { organizationDeleteText } from "./deleteText";

const COLUMNS: Column<Organization>[] = [
  { id: "name", header: "Name", value: (o) => o.name },
  {
    id: "website",
    header: "Website",
    value: (o) => o.website,
    cell: (o) => <WebsiteLink url={o.website} className="text-green-text underline-offset-2 hover:underline" />,
  },
  { id: "industry", header: "Industry", value: (o) => o.industry },
  { id: "contacts", header: "Contacts", value: (o) => o.contact_count, kind: "number", align: "right" },
  { id: "open_deals", header: "Open deals", value: (o) => o.open_deal_count, kind: "number", align: "right" },
];
const searchable = (o: Organization) => [o.name, o.website, o.industry];
const rowLink = (o: Organization) => `/organizations/${o.id}`;
const nameOf = (o: Organization) => o.name;

export function OrganizationsPage() {
  const organizations = useOrganizations();
  const remove = useDeleteOrganization();
  const toast = useToast();
  const [params, setParams] = useSearchParams();
  // ?add=1 comes from the dashboard and the contact and deal forms when there are no organizations yet (F4)
  const addRequested = params.get("add") === "1";
  const [editing, setEditing] = useState<Organization | "new" | null>(addRequested ? "new" : null);
  const [deleting, setDeleting] = useState<Organization | null>(null);

  // Once the dialog is open the address loses ?add=1, so a refresh doesn't open it again
  useEffect(() => {
    if (addRequested) {
      const next = new URLSearchParams(params);
      next.delete("add");
      setParams(next, { replace: true });
    }
  }, [addRequested, params, setParams]);

  const onEdit = useCallback((o: Organization) => setEditing(o), []);
  const onDelete = useCallback((o: Organization) => setDeleting(o), []);
  const onAdd = useCallback(() => setEditing("new"), []);

  return (
    <Page
      title="Organizations"
      band={
        <TableBand
          title="Organizations"
          action={
            <Button onClick={onAdd}>
              <Plus size={16} aria-hidden />
              Add organization
            </Button>
          }
        />
      }
    >
      {organizations.isError ? (
        <LoadError error={organizations.error} onRetry={() => organizations.refetch()} />
      ) : !organizations.data ? (
        <LoadingTable />
      ) : (
        <Panel>
          <DataTable
            rows={organizations.data}
            columns={COLUMNS}
            searchable={searchable}
            rowLink={rowLink}
            nameOf={nameOf}
            onEdit={onEdit}
            onDelete={onDelete}
            noun={{ one: "organization", many: "organizations" }}
            emptyTitle="Your organizations go here."
            emptyText="Add the companies you do business with. Contacts and deals each belong to one."
            addLabel="Add your first organization"
            onAdd={onAdd}
          />
        </Panel>
      )}
      <OrganizationDialog
        open={editing !== null}
        onOpenChange={(open) => !open && setEditing(null)}
        organization={editing === "new" || editing === null ? undefined : editing}
      />
      {deleting ? (
        <ConfirmDelete
          open
          onOpenChange={(open) => !open && setDeleting(null)}
          title={`Delete ${deleting.name}?`}
          description={organizationDeleteText(deleting)}
          confirmLabel="Delete organization"
          onConfirm={async () => {
            await remove.mutateAsync(deleting.id);
            toast("Organization deleted");
          }}
        />
      ) : null}
    </Page>
  );
}

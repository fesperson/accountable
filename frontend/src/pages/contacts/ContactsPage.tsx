import { useCallback, useState } from "react";
import { Link } from "react-router";
import { Plus } from "lucide-react";
import { useContacts, useDeleteContact } from "@/api/queries";
import type { Contact } from "@/api/types";
import { StatusBadge } from "@/components/Badges";
import { Page, Panel } from "@/components/Band";
import { ConfirmDelete } from "@/components/ConfirmDelete";
import { DataTable, type Column, type Filter } from "@/components/DataTable";
import { TableBand } from "@/components/RecordBand";
import { LoadError, LoadingTable } from "@/components/States";
import { useToast } from "@/components/Toast";
import { Button } from "@/components/ui/button";
import { contactDeleteText } from "../organizations/deleteText";
import { ContactDialog } from "./ContactDialog";

const COLUMNS: Column<Contact>[] = [
  { id: "name", header: "Name", value: (c) => c.name },
  { id: "job_title", header: "Job title", value: (c) => c.job_title },
  {
    id: "organization",
    header: "Organization",
    value: (c) => c.organization_name,
    cell: (c) =>
      c.organization_id ? (
        <Link
          to={`/organizations/${c.organization_id}`}
          className="underline-offset-2 hover:text-green-text hover:underline"
        >
          {c.organization_name}
        </Link>
      ) : (
        <span className="text-soft">None</span>
      ),
  },
  { id: "email", header: "Email", value: (c) => c.email },
  { id: "phone", header: "Phone", value: (c) => c.phone, className: "num text-[13.5px] whitespace-nowrap" },
  {
    id: "status",
    header: "Status",
    value: (c) => ["lead", "qualified", "customer"].indexOf(c.status),
    kind: "number",
    cell: (c) => <StatusBadge status={c.status} />,
  },
];
const searchable = (c: Contact) => [c.name, c.job_title, c.organization_name, c.email, c.phone];
const rowLink = (c: Contact) => `/contacts/${c.id}`;
const nameOf = (c: Contact) => c.name;
const FILTER: Filter<Contact> = {
  label: "Status",
  options: [
    { value: "lead", label: "Leads", test: (c) => c.status === "lead" },
    { value: "qualified", label: "Qualified", test: (c) => c.status === "qualified" },
    { value: "customer", label: "Customers", test: (c) => c.status === "customer" },
  ],
};

export function ContactsPage() {
  const contacts = useContacts();
  const remove = useDeleteContact();
  const toast = useToast();
  const [editing, setEditing] = useState<Contact | "new" | null>(null);
  const [deleting, setDeleting] = useState<Contact | null>(null);
  const onEdit = useCallback((c: Contact) => setEditing(c), []);
  const onDelete = useCallback((c: Contact) => setDeleting(c), []);
  const onAdd = useCallback(() => setEditing("new"), []);

  return (
    <Page
      title="Contacts"
      band={
        <TableBand
          title="Contacts"
          action={
            <Button onClick={onAdd}>
              <Plus size={16} aria-hidden />
              Add contact
            </Button>
          }
        />
      }
    >
      {contacts.isError ? (
        <LoadError error={contacts.error} onRetry={() => contacts.refetch()} />
      ) : !contacts.data ? (
        <LoadingTable />
      ) : (
        <Panel>
          <DataTable
            rows={contacts.data}
            columns={COLUMNS}
            searchable={searchable}
            rowLink={rowLink}
            nameOf={nameOf}
            onEdit={onEdit}
            onDelete={onDelete}
            noun={{ one: "contact", many: "contacts" }}
            emptyTitle="Your contacts go here."
            emptyText="Add the people you deal with: leads, qualified contacts and customers. Each works for an organization."
            addLabel="Add your first contact"
            onAdd={onAdd}
            filter={FILTER}
          />
        </Panel>
      )}
      {editing ? (
        <ContactDialog
          open
          onOpenChange={(open) => !open && setEditing(null)}
          contact={editing === "new" ? undefined : editing}
        />
      ) : null}
      {deleting ? (
        <ConfirmDelete
          open
          onOpenChange={(open) => !open && setDeleting(null)}
          title={`Delete ${deleting.name}?`}
          description={contactDeleteText(deleting)}
          confirmLabel="Delete contact"
          onConfirm={async () => {
            await remove.mutateAsync(deleting.id);
            toast("Contact deleted");
          }}
        />
      ) : null}
    </Page>
  );
}

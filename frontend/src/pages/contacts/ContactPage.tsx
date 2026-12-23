import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router";
import { Plus } from "lucide-react";
import { useContact, useDeleteContact } from "@/api/queries";
import type { ContactDetail } from "@/api/types";
import { LateBadge, StageBadge, StatusBadge } from "@/components/Badges";
import { Page } from "@/components/Band";
import { ConfirmDelete } from "@/components/ConfirmDelete";
import { RecordBand } from "@/components/RecordBand";
import { RecordPage } from "@/components/RecordPage";
import { Facts, SidePanel } from "@/components/SidePanel";
import { Timeline } from "@/components/Timeline";
import { useToast } from "@/components/Toast";
import { Button } from "@/components/ui/button";
import { formatDate, money } from "@/lib/format";
import { DealDialog } from "../deals/DealDialog";
import { contactDeleteText } from "../organizations/deleteText";
import { ContactDialog } from "./ContactDialog";

export function ContactPage() {
  const id = Number(useParams().id);
  const query = useContact(id);
  return (
    <RecordPage query={query} what="contact" back="/contacts" backLabel="Go to contacts">
      {(contact) => <Contact contact={contact} />}
    </RecordPage>
  );
}

const link = "text-green-text underline-offset-2 hover:underline";

function Contact({ contact }: { contact: ContactDetail }) {
  const navigate = useNavigate();
  const remove = useDeleteContact();
  const toast = useToast();
  const [dialog, setDialog] = useState<"edit" | "delete" | "deal" | null>(null);
  const close = (open: boolean) => !open && setDialog(null);

  return (
    <Page
      title={contact.name}
      band={
        <RecordBand
          section="Contacts"
          sectionTo="/contacts"
          name={contact.name}
          noun="contact"
          onEdit={() => setDialog("edit")}
          onDelete={() => setDialog("delete")}
          facts={[
            { label: "Status", value: <StatusBadge status={contact.status} /> },
            {
              label: "Organization",
              value: contact.organization ? (
                <Link
                  to={`/organizations/${contact.organization.id}`}
                  className="text-green underline-offset-2 hover:underline"
                >
                  {contact.organization.name}
                </Link>
              ) : (
                "None"
              ),
            },
            { label: "Job title", value: contact.job_title ?? "Not set" },
            {
              label: "Email",
              value: contact.email ? (
                <a href={`mailto:${contact.email}`} className="underline-offset-2 hover:underline">
                  {contact.email}
                </a>
              ) : (
                "Not set"
              ),
            },
            { label: "Phone", value: contact.phone ? <span className="num">{contact.phone}</span> : "Not set" },
          ]}
        />
      }
    >
      <div className="grid grid-cols-[minmax(0,1fr)_380px] items-start gap-[22px]">
        <Timeline kind="contact" id={contact.id} name={contact.name} />
        <div className="grid gap-[22px]">
          <SidePanel title="Organization">
            {contact.organization ? (
              <Facts
                rows={[
                  {
                    label: "Name",
                    value: (
                      <Link to={`/organizations/${contact.organization.id}`} className={link}>
                        {contact.organization.name}
                      </Link>
                    ),
                  },
                  { label: "Industry", value: contact.organization.industry ?? "Not set" },
                  { label: "Contacts", value: <span className="num">{contact.organization.contact_count}</span> },
                ]}
              />
            ) : (
              <p className="text-soft">This contact's organization was deleted. Edit the contact to choose another.</p>
            )}
          </SidePanel>
          <SidePanel
            title="Deals"
            action={
              <Button variant="secondary" size="sm" onClick={() => setDialog("deal")}>
                <Plus size={15} aria-hidden />
                Add deal
              </Button>
            }
          >
            <p className="-mt-2 mb-3 text-[13.5px] text-soft">
              Deals {contact.name.split(" ")[0]} is the main contact for
            </p>
            {contact.deals.length === 0 ? (
              <p className="text-soft">None yet.</p>
            ) : (
              <ul className="divide-y divide-light">
                {contact.deals.map((d) => (
                  <li key={d.id} className="py-2.5">
                    <div className="flex items-baseline justify-between gap-3">
                      <Link
                        to={`/deals/${d.id}`}
                        className="font-semibold underline-offset-2 hover:text-green-text hover:underline"
                      >
                        {d.name}
                      </Link>
                      <span className="num text-[14px] font-semibold">{money(d.value_cents)}</span>
                    </div>
                    <div className="mt-1 flex items-center justify-between text-[13px] text-soft">
                      <StageBadge stage={d.stage} />
                      <span className={`num flex items-center gap-2 ${d.is_late ? "text-raspberry-text" : ""}`}>
                        {formatDate(d.close_date)}
                        {d.is_late ? <LateBadge /> : null}
                      </span>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </SidePanel>
        </div>
      </div>
      {dialog === "edit" ? <ContactDialog open onOpenChange={close} contact={contact} /> : null}
      {dialog === "deal" ? (
        <DealDialog open onOpenChange={close} organizationId={contact.organization_id} contactId={contact.id} />
      ) : null}
      <ConfirmDelete
        open={dialog === "delete"}
        onOpenChange={close}
        title={`Delete ${contact.name}?`}
        description={contactDeleteText(contact)}
        confirmLabel="Delete contact"
        onConfirm={async () => {
          await remove.mutateAsync(contact.id);
          toast("Contact deleted");
          navigate("/contacts");
        }}
      />
    </Page>
  );
}

import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router";
import { Plus } from "lucide-react";
import { useDeleteOrganization, useOrganization } from "@/api/queries";
import type { OrganizationDetail } from "@/api/types";
import { LateBadge, StageBadge, StatusBadge } from "@/components/Badges";
import { Page, Panel } from "@/components/Band";
import { ConfirmDelete } from "@/components/ConfirmDelete";
import { RecordBand, WebsiteLink } from "@/components/RecordBand";
import { RecordPage } from "@/components/RecordPage";
import { useToast } from "@/components/Toast";
import { Button } from "@/components/ui/button";
import { formatDate, money, plural } from "@/lib/format";
import { ContactDialog } from "../contacts/ContactDialog";
import { DealDialog } from "../deals/DealDialog";
import { OrganizationDialog } from "./OrganizationDialog";
import { organizationDeleteText } from "./deleteText";

export function OrganizationPage() {
  const id = Number(useParams().id);
  const query = useOrganization(id);
  return (
    <RecordPage query={query} what="organization" back="/organizations" backLabel="Go to organizations">
      {(org) => <Organization org={org} />}
    </RecordPage>
  );
}

function Organization({ org }: { org: OrganizationDetail }) {
  const navigate = useNavigate();
  const remove = useDeleteOrganization();
  const toast = useToast();
  const [dialog, setDialog] = useState<"edit" | "delete" | "contact" | "deal" | null>(null);
  const close = (open: boolean) => !open && setDialog(null);

  return (
    <Page
      title={org.name}
      band={
        <RecordBand
          section="Organizations"
          sectionTo="/organizations"
          name={org.name}
          noun="organization"
          onEdit={() => setDialog("edit")}
          onDelete={() => setDialog("delete")}
          facts={[
            { label: "Industry", value: org.industry ?? "Not set" },
            {
              label: "Website",
              value: org.website ? (
                <WebsiteLink url={org.website} className="text-green underline-offset-2 hover:underline" />
              ) : (
                "Not set"
              ),
            },
            { label: "Contacts", value: <span className="num">{org.contact_count}</span> },
            { label: "Open deals", value: <span className="num">{org.open_deal_count}</span> },
          ]}
        />
      }
    >
      {org.notes ? (
        <Panel className="mb-[22px]">
          <h2 className="text-[21px] tracking-[-0.015em]">Notes</h2>
          <p className="mt-2 max-w-[80ch] break-words whitespace-pre-line text-ink">{org.notes}</p>
        </Panel>
      ) : null}
      <div className="grid grid-cols-2 gap-[22px]">
        <Panel aria-labelledby="org-contacts">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h2 id="org-contacts" className="text-[21px] tracking-[-0.015em]">
                Contacts
              </h2>
              <p className="mt-0.5 text-soft">
                {plural(org.contacts.length, "person", "people")} at {org.name}
              </p>
            </div>
            <Button variant="secondary" onClick={() => setDialog("contact")}>
              <Plus size={16} aria-hidden />
              Add contact
            </Button>
          </div>
          {org.contacts.length === 0 ? (
            <p className="py-6 text-center text-soft">No contacts yet.</p>
          ) : (
            <ul className="divide-y divide-light">
              {org.contacts.map((c) => (
                <li key={c.id} className="flex items-center justify-between gap-4 py-3">
                  <div className="min-w-0">
                    <Link
                      to={`/contacts/${c.id}`}
                      className="font-semibold underline-offset-2 hover:text-green-text hover:underline"
                    >
                      {c.name}
                    </Link>
                    <p className="truncate text-[13.5px] text-soft">
                      {[c.job_title, c.email].filter(Boolean).join(" · ") || "No details"}
                    </p>
                  </div>
                  <StatusBadge status={c.status} />
                </li>
              ))}
            </ul>
          )}
        </Panel>
        <Panel aria-labelledby="org-deals">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h2 id="org-deals" className="text-[21px] tracking-[-0.015em]">
                Deals
              </h2>
              <p className="mt-0.5 text-soft">
                {plural(org.deals.length, "deal")} with {org.name}
              </p>
            </div>
            <Button variant="secondary" onClick={() => setDialog("deal")}>
              <Plus size={16} aria-hidden />
              Add deal
            </Button>
          </div>
          {org.deals.length === 0 ? (
            <p className="py-6 text-center text-soft">No deals yet.</p>
          ) : (
            <ul className="divide-y divide-light">
              {org.deals.map((d) => (
                <li key={d.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 py-3">
                  <Link
                    to={`/deals/${d.id}`}
                    className="truncate font-semibold underline-offset-2 hover:text-green-text hover:underline"
                  >
                    {d.name}
                  </Link>
                  <span className="num text-right font-semibold">{money(d.value_cents)}</span>
                  <span className="flex items-center gap-3 text-[13.5px] text-soft">
                    <StageBadge stage={d.stage} />
                    {d.is_late ? <LateBadge /> : null}
                  </span>
                  <span className={`num text-right text-[13px] ${d.is_late ? "text-raspberry-dark" : "text-soft"}`}>
                    {formatDate(d.close_date)}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </Panel>
      </div>
      <OrganizationDialog open={dialog === "edit"} onOpenChange={close} organization={org} />
      {dialog === "contact" ? <ContactDialog open onOpenChange={close} organizationId={org.id} /> : null}
      {dialog === "deal" ? <DealDialog open onOpenChange={close} organizationId={org.id} /> : null}
      <ConfirmDelete
        open={dialog === "delete"}
        onOpenChange={close}
        title={`Delete ${org.name}?`}
        description={organizationDeleteText(org)}
        confirmLabel="Delete organization"
        onConfirm={async () => {
          await remove.mutateAsync(org.id);
          toast("Organization deleted");
          navigate("/organizations");
        }}
      />
    </Page>
  );
}

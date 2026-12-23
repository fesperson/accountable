import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router";
import { useDeal, useDeleteDeal } from "@/api/queries";
import type { DealDetail } from "@/api/types";
import { LateBadge, StageBadge, StatusBadge } from "@/components/Badges";
import { Page } from "@/components/Band";
import { ConfirmDelete } from "@/components/ConfirmDelete";
import { RecordBand } from "@/components/RecordBand";
import { RecordPage } from "@/components/RecordPage";
import { Facts, SidePanel } from "@/components/SidePanel";
import { Timeline } from "@/components/Timeline";
import { useToast } from "@/components/Toast";
import { formatDate, money } from "@/lib/format";
import { isOpen } from "@/lib/stages";
import { dealDeleteText } from "../organizations/deleteText";
import { DealDialog } from "./DealDialog";

export function DealPage() {
  const id = Number(useParams().id);
  const query = useDeal(id);
  return (
    <RecordPage query={query} what="deal" back="/deals" backLabel="Go to deals">
      {(deal) => <Deal deal={deal} />}
    </RecordPage>
  );
}

const link = "text-green-text underline-offset-2 hover:underline";

function Deal({ deal }: { deal: DealDetail }) {
  const navigate = useNavigate();
  const remove = useDeleteDeal();
  const toast = useToast();
  const [dialog, setDialog] = useState<"edit" | "delete" | null>(null);
  const close = (open: boolean) => !open && setDialog(null);
  const open = isOpen(deal.stage);

  return (
    <Page
      title={deal.name}
      band={
        <RecordBand
          section="Deals"
          sectionTo="/deals"
          name={deal.name}
          noun="deal"
          onEdit={() => setDialog("edit")}
          onDelete={() => setDialog("delete")}
          facts={[
            {
              label: "Stage",
              value: (
                <span className="inline-flex rounded-md bg-panel px-2 py-0.5 text-[14px] text-ink">
                  <StageBadge stage={deal.stage} />
                </span>
              ),
            },
            {
              label: "Value",
              value: (
                <span className="num text-[20px] font-semibold tracking-[-0.03em]">{money(deal.value_cents)}</span>
              ),
            },
            {
              label: "Probability",
              value: <span className="num text-[20px] font-semibold tracking-[-0.03em]">{deal.probability}%</span>,
            },
            {
              label: open ? "Expected close" : "Closed",
              value: (
                <span
                  className="num inline-flex items-center gap-2 text-[20px] font-semibold tracking-[-0.03em]"
                  data-testid="deal-close-date"
                >
                  {formatDate(deal.close_date)}
                  {deal.is_late ? <LateBadge className="text-[12px]" /> : null}
                </span>
              ),
            },
            {
              label: "Organization",
              value: deal.organization ? (
                <Link
                  to={`/organizations/${deal.organization.id}`}
                  className="text-green underline-offset-2 hover:underline"
                >
                  {deal.organization.name}
                </Link>
              ) : (
                "None"
              ),
            },
          ]}
        />
      }
    >
      <div className="grid grid-cols-[minmax(0,1fr)_380px] items-start gap-[22px]">
        <Timeline kind="deal" id={deal.id} name={deal.name} />
        <div className="grid gap-[22px]">
          <SidePanel title="Details">
            <Facts
              rows={[
                { label: "Stage", value: <StageBadge stage={deal.stage} /> },
                { label: "Value", value: <span className="num">{money(deal.value_cents)}</span> },
                { label: "Probability", value: <span className="num">{deal.probability}%</span> },
                {
                  label: "Expected revenue",
                  value: (
                    <span className="num">{money(Math.floor((deal.value_cents * deal.probability + 50) / 100))}</span>
                  ),
                },
                {
                  label: "Expected close",
                  value: (
                    <span className={`num ${deal.is_late ? "text-raspberry-text" : ""}`}>
                      {formatDate(deal.expected_close_date)}
                      {deal.is_late ? " · late" : ""}
                    </span>
                  ),
                },
                ...(deal.actual_close_date
                  ? [
                      {
                        label: "Actual close",
                        value: <span className="num">{formatDate(deal.actual_close_date)}</span>,
                      },
                    ]
                  : []),
              ]}
            />
          </SidePanel>
          <SidePanel title="Organization">
            {deal.organization ? (
              <Facts
                rows={[
                  {
                    label: "Name",
                    value: (
                      <Link to={`/organizations/${deal.organization.id}`} className={link}>
                        {deal.organization.name}
                      </Link>
                    ),
                  },
                  { label: "Industry", value: deal.organization.industry ?? "Not set" },
                ]}
              />
            ) : (
              <p className="text-soft">This deal's organization was deleted. Edit the deal to choose another.</p>
            )}
          </SidePanel>
          <SidePanel title="Main contact">
            {deal.main_contact ? (
              <Facts
                rows={[
                  {
                    label: "Name",
                    value: (
                      <Link to={`/contacts/${deal.main_contact.id}`} className={link}>
                        {deal.main_contact.name}
                      </Link>
                    ),
                  },
                  { label: "Job title", value: deal.main_contact.job_title ?? "Not set" },
                  {
                    label: "Email",
                    value: deal.main_contact.email ? (
                      <a
                        href={`mailto:${deal.main_contact.email}`}
                        className={`${link} block truncate`}
                        title={deal.main_contact.email}
                      >
                        {deal.main_contact.email}
                      </a>
                    ) : (
                      "Not set"
                    ),
                  },
                  { label: "Status", value: <StatusBadge status={deal.main_contact.status} /> },
                ]}
              />
            ) : (
              <p className="text-soft">No main contact. Edit the deal to choose one.</p>
            )}
          </SidePanel>
        </div>
      </div>
      {dialog === "edit" ? <DealDialog open onOpenChange={close} deal={deal} /> : null}
      <ConfirmDelete
        open={dialog === "delete"}
        onOpenChange={close}
        title={`Delete ${deal.name}?`}
        description={dealDeleteText(deal)}
        confirmLabel="Delete deal"
        onConfirm={async () => {
          await remove.mutateAsync(deal.id);
          toast("Deal deleted");
          navigate("/deals");
        }}
      />
    </Page>
  );
}

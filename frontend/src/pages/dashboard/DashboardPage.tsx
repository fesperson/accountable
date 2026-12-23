import { Link } from "react-router";
import { Plus } from "lucide-react";
import { errorMessage } from "@/api/client";
import { useChangeActivity, useDashboard } from "@/api/queries";
import type { Activity, Dashboard, MonthFigure } from "@/api/types";
import { Band, Panel, usePageTitle } from "@/components/Band";
import { BandBone, Bone, LoadError } from "@/components/States";
import { useToast } from "@/components/Toast";
import { Button } from "@/components/ui/button";
import { money, plural } from "@/lib/format";
import { cn } from "@/lib/utils";
import { DealsWonChart } from "./DealsWonChart";
import { FollowUps } from "./FollowUps";
import { Funnel } from "./Funnel";
import { PipelineVisual } from "./PipelineVisual";
import { RecentActivity } from "./RecentActivity";
import { RevenueChart } from "./RevenueChart";

export function DashboardPage() {
  usePageTitle("Dashboard");
  const dashboard = useDashboard();
  const change = useChangeActivity();
  const toast = useToast();
  const d = dashboard.data;

  const markDone = async (activity: Activity) => {
    try {
      await change.mutateAsync({ id: activity.id, body: { follow_up_done: true } });
      toast("Follow-up marked done");
    } catch (error) {
      toast(errorMessage(error), "error");
    }
  };

  return (
    <div className="min-h-screen bg-page">
      <Band>{d ? <Scene d={d} /> : <SceneLoading />}</Band>
      <main className="px-10 pt-[22px] pb-10">
        {dashboard.isError ? (
          <LoadError error={dashboard.error} onRetry={() => dashboard.refetch()} />
        ) : d ? (
          <>
            {d.record_count === 0 ? (
              <Panel className="mb-[22px] flex items-center justify-between gap-6">
                <div>
                  <p className="font-serif text-[30px] leading-tight">Start with your first organization.</p>
                  <p className="mt-1 text-soft">
                    Add a company you do business with, then its contacts and deals. The dashboard fills in as you go.
                  </p>
                </div>
                <Button asChild>
                  <Link to="/organizations?add=1">
                    <Plus size={16} aria-hidden />
                    Add your first organization
                  </Link>
                </Button>
              </Panel>
            ) : null}
            <div className="grid grid-cols-2 gap-[22px]">
              <PipelineVisual
                stages={d.stages}
                total={d.open_pipeline_cents}
                expected={d.expected_revenue_cents}
                count={d.open_count}
              />
              <Funnel funnel={d.funnel} />
              <FollowUps followUps={d.follow_ups} onDone={markDone} />
              <RecentActivity recent={d.recent} today={d.today} />
            </div>
          </>
        ) : (
          <div className="grid grid-cols-2 gap-[22px]" aria-busy="true" aria-label="Loading">
            {[0, 1, 2, 3].map((i) => (
              <Panel key={i}>
                <Bone className="mb-3 h-6 w-40" />
                <Bone className="mb-6 h-4 w-60" />
                <Bone className="mb-3 h-4 w-full" />
                <Bone className="mb-3 h-4 w-5/6" />
                <Bone className="h-4 w-2/3" />
              </Panel>
            ))}
          </div>
        )}
      </main>
    </div>
  );
}

function Scene({ d }: { d: Dashboard }) {
  const year = (m: MonthFigure) => m.month.slice(0, 4);
  const figures = [
    {
      label: "Open pipeline",
      value: money(d.open_pipeline_cents),
      sub: `${plural(d.open_count, "deal")}, ${d.late_count} late`,
      testId: "fig-open",
    },
    {
      label: "Expected revenue",
      value: money(d.expected_revenue_cents),
      sub: "Value times probability",
      testId: "fig-expected",
    },
    {
      label: "Won this month",
      value: money(d.won_this_month_cents),
      sub: `${plural(d.won_this_month_count, "deal")}. ${d.last_month_label} was ${money(d.won_last_month_cents)}`,
      testId: "fig-won",
    },
    {
      label: "Follow-ups overdue",
      value: String(d.follow_ups_overdue),
      sub: `${d.follow_ups_due_today} more due today`,
      testId: "fig-overdue",
      hot: d.follow_ups_overdue > 0,
    },
  ];
  return (
    <>
      <h1
        className="pt-[18px] pb-[26px] font-serif text-[46px] leading-[1.1] font-normal tracking-[-0.01em]"
        data-testid="opening"
      >
        {money(d.won_last_12_months_cents)} won in the last 12 months.
      </h1>
      <div className="grid grid-cols-[250px_minmax(0,1fr)] gap-11 pb-[34px]">
        <dl className="grid content-between gap-[22px]">
          {figures.map((f) => (
            <div key={f.label}>
              <dt className="font-medium text-mist">{f.label}</dt>
              <dd
                className={cn(
                  "num text-[29px] leading-[1.25] font-semibold tracking-[-0.045em]",
                  f.hot && "my-[2px] mb-[3px] inline-block rounded-[10px] bg-raspberry-dark px-[13px]",
                )}
                data-testid={f.testId}
              >
                {f.value}
              </dd>
              <dd className="text-[13.5px] text-mist">{f.sub}</dd>
            </div>
          ))}
        </dl>
        <div>
          <h2 className="text-[15px] font-semibold">Revenue won by month</h2>
          <div className="mb-5">
            <RevenueChart months={d.months} year={year} />
          </div>
          <h2 className="text-[15px] font-semibold">Deals won by month</h2>
          <div className="mt-1.5">
            <DealsWonChart months={d.months} year={year} />
          </div>
        </div>
      </div>
    </>
  );
}

function SceneLoading() {
  return (
    <div aria-busy="true" aria-label="Loading">
      <BandBone className="mt-[18px] mb-[26px] h-12 w-[560px]" />
      <div className="grid grid-cols-[250px_minmax(0,1fr)] gap-11 pb-[34px]">
        <div className="grid gap-[22px]">
          {[0, 1, 2, 3].map((i) => (
            <BandBone key={i} className="h-20 w-full" />
          ))}
        </div>
        <BandBone className="h-[440px] w-full" />
      </div>
    </div>
  );
}

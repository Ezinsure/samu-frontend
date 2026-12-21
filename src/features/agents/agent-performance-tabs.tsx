"use client";

import { ClipboardCheck, GraduationCap, Award } from "lucide-react";
import { DataTable, type DataTableColumn } from "@/components/shared/data-table";
import { ErrorState } from "@/components/shared/error-state";
import { KpiCard } from "@/components/shared/kpi-card";
import { StatusBadge } from "@/components/shared/status-badge";
import { Skeleton } from "@/components/ui/skeleton";
import { AttendanceHistory } from "@/features/training/attendance-history";
import {
  getAgentPerformance,
  type AgentPerformance,
} from "@/lib/api/agents";
import { useAsyncData } from "@/lib/hooks/use-async-data";

/** Visits / confirmation KPIs for one agent (no GPS or validation). */
function VisitsPanel({ visits }: { visits: AgentPerformance["visits"] }) {
  return (
    <div className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-3">
        <KpiCard
          title="Total visits"
          value={visits.total}
          context={
            visits.lastVisitAt
              ? `Last ${new Date(visits.lastVisitAt).toLocaleDateString()}`
              : "Never visited"
          }
          icon={ClipboardCheck}
        />
        <KpiCard title="Last 30 days" value={visits.last30Days} />
        <KpiCard
          title="Confirmation rate"
          value={
            visits.confirmationRatePercent == null
              ? "—"
              : `${visits.confirmationRatePercent}%`
          }
          context={
            visits.confirmed + visits.disputed === 0
              ? "No answers yet"
              : `${visits.confirmed} confirmed · ${visits.disputed} disputed`
          }
        />
      </div>
      <div className="flex flex-wrap gap-2 text-sm">
        <StatusBadge
          label={`${visits.pending} pending`}
          tone="warning"
          showIcon={false}
        />
        <StatusBadge
          label={`${visits.expired} expired`}
          tone="neutral"
          showIcon={false}
        />
        <StatusBadge
          label={`${visits.deliveryFailed} email failed`}
          tone={visits.deliveryFailed > 0 ? "danger" : "neutral"}
          showIcon={false}
        />
      </div>
    </div>
  );
}

type EvalItem = AgentPerformance["evaluations"]["items"][number];

/** Submitted scores plus open evaluations the agent still needs to take. */
function EvaluationsPanel({
  evaluations,
  clientsRegistered,
  examScore,
  hideClients = false,
}: {
  evaluations: AgentPerformance["evaluations"];
  clientsRegistered: number;
  examScore: number | null;
  hideClients?: boolean;
}) {
  const columns: DataTableColumn<EvalItem>[] = [
    {
      id: "title",
      header: "Evaluation",
      // Title only — TCs can see scores here but the Irembo results page is partner/HO.
      cell: (row) => <span className="font-medium">{row.title}</span>,
    },
    {
      id: "score",
      header: "Score",
      cell: (row) => `${row.scoreCorrect}/${row.scoreTotal}`,
    },
    {
      id: "percent",
      header: "%",
      align: "right",
      cell: (row) => `${row.percent}%`,
    },
    {
      id: "when",
      header: "Submitted",
      cell: (row) => new Date(row.submittedAt).toLocaleString(),
    },
  ];

  return (
    <div className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-3">
        <KpiCard
          title="Average score"
          value={
            evaluations.averagePercent == null
              ? "—"
              : `${evaluations.averagePercent}%`
          }
          context={`${evaluations.submitted} submission${evaluations.submitted === 1 ? "" : "s"}`}
          icon={Award}
        />
        {hideClients ? null : (
          <KpiCard title="Clients registered" value={clientsRegistered} />
        )}
        <KpiCard
          title="Exam score"
          value={examScore == null ? "—" : examScore}
        />
      </div>

      {!evaluations.hasPortalAccount ? (
        <p className="rounded-[var(--radius-md)] border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-950 dark:border-amber-900/60 dark:bg-amber-950/40 dark:text-amber-100">
          This agent has no portal login yet, so they cannot take evaluations.
          Create one from the overview once they are certified and have an email.
        </p>
      ) : evaluations.pending.length > 0 ? (
        <div className="space-y-2">
          <p className="text-sm font-medium">
            Open evaluations ({evaluations.pending.length})
          </p>
          <ul className="space-y-1 text-sm">
            {evaluations.pending.map((p) => (
              <li key={p.campaignId} className="text-foreground-secondary">
                {p.title}
                {p.closesAt
                  ? ` · closes ${new Date(p.closesAt).toLocaleDateString()}`
                  : ""}
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      <DataTable
        data={evaluations.items}
        getRowId={(row) => row.campaignId}
        columns={columns}
        emptyTitle="No evaluation scores yet"
        emptyDescription="Scores appear here after the agent submits an evaluation."
      />
    </div>
  );
}

/**
 * Performance / Training / Evaluations panels for the agent profile.
 * Loaded on demand so the overview tab stays fast.
 */
export function AgentPerformancePanels({
  agentId,
  tab,
  hideClients = false,
}: {
  agentId: string;
  tab: "performance" | "training" | "evaluations";
  hideClients?: boolean;
}) {
  const state = useAsyncData(
    () => getAgentPerformance(agentId),
    `agent-performance:${agentId}`,
  );

  if (state.error) {
    return (
      <ErrorState
        title="Could not load performance"
        description={state.error}
        onRetry={state.reload}
      />
    );
  }
  if (state.loading || !state.data) {
    return <Skeleton className="h-64 w-full" />;
  }

  const data = state.data;
  if (tab === "performance") return <VisitsPanel visits={data.visits} />;
  if (tab === "training") {
    return (
      <div className="space-y-3">
        <p className="flex items-center gap-2 text-sm text-foreground-secondary">
          <GraduationCap className="h-4 w-4" aria-hidden />
          Training attendance for this agent
        </p>
        <AttendanceHistory
          data={data.training}
          emptyDescription="Sessions this agent was expected at will appear here."
        />
      </div>
    );
  }
  return (
    <EvaluationsPanel
      evaluations={data.evaluations}
      clientsRegistered={data.clientsRegistered}
      examScore={data.examScore}
      hideClients={hideClients}
    />
  );
}

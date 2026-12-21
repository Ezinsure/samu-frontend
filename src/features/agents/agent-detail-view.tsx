import Link from "next/link";
import { PageHeader } from "@/components/shared/page-header";
import { StatusBadge } from "@/components/shared/status-badge";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  agentStatusTone,
  canCaptureVisits,
  complianceLabel,
  complianceTone,
  type AgentDetail,
} from "@/lib/api";
import type { Agent, SessionUser } from "@/types";
import {
  lifecycleStatusLabel,
  networkRoleLabel,
  networkRoleTone,
} from "@/lib/network-labels";
import { canViewAgentPerformance } from "@/lib/api/agents";
import { AgentAssignmentsTab, AgentVisitsTab } from "./agent-history-tabs";
import { AgentLocationHistoryTab } from "./agent-location-history-tab";
import { AgentOverviewTab } from "./agent-overview-tab";
import { AgentPerformancePanels } from "./agent-performance-tabs";
import { AgentPipelineActions } from "./agent-pipeline-actions";
import { AgentPortalAccountAction } from "./agent-portal-account-action";
import { AgentServicesTab } from "./agent-services-tab";

/** Full agent profile: status badges plus overview/services/history tabs. */
export function AgentDetailView({
  detail,
  canManage,
  viewer,
  onAgentUpdated,
  onDetailRefresh,
}: {
  detail: AgentDetail;
  canManage: boolean;
  viewer?: SessionUser | null;
  onAgentUpdated?: (agent: Agent) => void;
  onDetailRefresh?: () => void;
}) {
  const { agent } = detail;
  const canCapture = canCaptureVisits(viewer);
  // Partners review visit content, never GPS evidence (mirrors the /visits pages).
  const isIrembo = viewer?.role === "IREMBO_PARTNER";
  const showPerformance = canViewAgentPerformance(viewer);

  return (
    <div className="space-y-6">
      <PageHeader
        title={agent.name}
        description={`${agent.code} · ${agent.geo.district}, ${agent.geo.sector}`}
        actions={
          <>
            <Button asChild variant="secondary">
              <Link href="/agents">Back</Link>
            </Button>
            {canCapture ? (
              <Button asChild>
                <Link href={`/visits/new?agentId=${encodeURIComponent(agent.id)}`}>
                  Capture visit
                </Link>
              </Button>
            ) : null}
            {canManage ? (
              <Button asChild variant={canCapture ? "secondary" : "default"}>
                <Link href={`/agents/${agent.id}/edit`}>Edit agent</Link>
              </Button>
            ) : null}
          </>
        }
      />

      <div className="flex flex-wrap gap-2">
        <StatusBadge
          label={agent.networkRole ?? networkRoleLabel(agent.status)}
          tone={networkRoleTone(agent.status)}
        />
        <StatusBadge
          label={agent.lifecycleLabel ?? lifecycleStatusLabel(agent.status)}
          tone={agentStatusTone(agent.status)}
        />
        <StatusBadge
          label={complianceLabel(agent.compliance)}
          tone={complianceTone(agent.compliance)}
        />
        <StatusBadge
          label={agent.nidVerified ? "NID verified" : "NID pending"}
          tone={agent.nidVerified ? "success" : "warning"}
        />
      </div>

      <AgentPipelineActions
        agent={agent}
        viewer={viewer}
        onAgentUpdated={onAgentUpdated}
      />

      <AgentPortalAccountAction
        detail={detail}
        viewer={viewer}
        onCreated={onDetailRefresh}
      />

      <Tabs defaultValue="overview">
        <TabsList>
          <TabsTrigger value="overview">Overview</TabsTrigger>
          {!isIrembo ? (
            <TabsTrigger value="services">Services</TabsTrigger>
          ) : null}
          {showPerformance ? (
            <TabsTrigger value="performance">Performance</TabsTrigger>
          ) : null}
          {showPerformance ? (
            <TabsTrigger value="training">Training</TabsTrigger>
          ) : null}
          {showPerformance ? (
            <TabsTrigger value="evaluations">Evaluations</TabsTrigger>
          ) : null}
          <TabsTrigger value="visits">Visit history</TabsTrigger>
          <TabsTrigger value="assignments">Assignments</TabsTrigger>
          {!isIrembo ? (
            <TabsTrigger value="locations">Location history</TabsTrigger>
          ) : null}
        </TabsList>

        <TabsContent value="overview" className="grid gap-4 lg:grid-cols-2">
          <AgentOverviewTab
            detail={detail}
            hideGps={isIrembo}
            hideClients={isIrembo}
          />
        </TabsContent>
        {!isIrembo ? (
          <TabsContent value="services" className="grid gap-3 sm:grid-cols-2">
            <AgentServicesTab services={agent.services} />
          </TabsContent>
        ) : null}
        {showPerformance ? (
          <TabsContent value="performance">
            <AgentPerformancePanels
              agentId={agent.id}
              tab="performance"
              hideClients={isIrembo}
            />
          </TabsContent>
        ) : null}
        {showPerformance ? (
          <TabsContent value="training">
            <AgentPerformancePanels
              agentId={agent.id}
              tab="training"
              hideClients={isIrembo}
            />
          </TabsContent>
        ) : null}
        {showPerformance ? (
          <TabsContent value="evaluations">
            <AgentPerformancePanels
              agentId={agent.id}
              tab="evaluations"
              hideClients={isIrembo}
            />
          </TabsContent>
        ) : null}
        <TabsContent value="visits">
          <AgentVisitsTab
            visits={detail.visits}
            hideInternalSignals={isIrembo}
          />
        </TabsContent>
        <TabsContent value="assignments">
          <AgentAssignmentsTab assignments={detail.assignments} />
        </TabsContent>
        {!isIrembo ? (
          <TabsContent value="locations">
            <AgentLocationHistoryTab agentId={agent.id} />
          </TabsContent>
        ) : null}
      </Tabs>
    </div>
  );
}

import {
  API_BASE_URL,
  ApiError,
  apiRequest,
  getErrorMessage,
} from "@/lib/http/client";
import { apiRequestList } from "@/lib/http/list";
import { runMutation } from "@/lib/http/mutation";
import type { AttendanceSummary } from "@/lib/api/training";
import type {
  Agent,
  AgentServices,
  AgentStatus,
  ComplianceTone,
  GeoLocation,
  ListQuery,
  Paginated,
  SessionUser,
  Visit,
} from "@/types";

export interface AgentQuery extends ListQuery {
  province?: string;
  district?: string;
  status?: string;
  tcUserId?: string;
  compliance?: string;
  /** Admin/Ops only: "none" lists agents still waiting for a portal login. */
  portalAccount?: "none" | "has";
}

export interface AgentExportQuery {
  search?: string;
  province?: string;
  district?: string;
  status?: string;
  compliance?: string;
  tcUserId?: string;
  /** YYYY-MM-DD inclusive */
  createdFrom?: string;
  /** YYYY-MM-DD inclusive */
  createdTo?: string;
}

export interface AgentAssignment {
  id: string;
  agentId: string;
  tcUserId: string;
  tcName: string;
  startedAt: string;
  endedAt?: string;
  active: boolean;
}

export interface AgentDetail {
  agent: Agent;
  visits: Visit[];
  assignments: AgentAssignment[];
  tcName: string;
  /** Linked SAMU login when the agent already has a portal account. */
  portalAccount?: {
    id: string;
    email: string;
    name: string;
    status: string;
  } | null;
}

export interface AgentInput {
  name: string;
  phone: string;
  email?: string;
  code?: string;
  status: AgentStatus;
  geo: GeoLocation;
  registeredLocation: { lat: number; lng: number };
  tcUserId?: string | null;
  services: AgentServices;
  clientsRegistered?: number;
  recruitedThisMonth?: boolean;
  reactivatedThisMonth?: boolean;
  nidVerified?: boolean;
  nidNumber?: string;
  age?: number;
  gender?: string;
  education?: string;
  tin?: string;
  businessType?: string;
  venue?: string;
  emergencyContactName?: string;
  emergencyContactPhone?: string;
  criminalRecordBillId?: string;
  hasPrinterScanner?: boolean;
  hasComputer?: boolean;
  officeType?: "kiosk" | "room" | "desk";
  building?: string;
}

export interface AgentFilterOptions {
  provinces: string[];
  districts: string[];
  statuses: string[];
  coordinators: Array<{ id: string; name: string }>;
}

export type AgentRow = Agent & { tcName: string };

export type AgentMutationResult =
  | { ok: true; agent: Agent }
  | { ok: false; error: string };

/** UI hint only — the API enforces the real permission. */
export function canCreateAgents(viewer?: SessionUser | null) {
  return (
    viewer?.role === "ADMIN" ||
    viewer?.role === "TERRITORY_COORDINATOR" ||
    viewer?.role === "COMMUNITY_OPPORTUNITY_ASSOCIATE"
  );
}

/** Edit / manage existing agents — Admin or assigned TC. */
export function canManageAgents(viewer?: SessionUser | null) {
  return (
    viewer?.role === "ADMIN" || viewer?.role === "TERRITORY_COORDINATOR"
  );
}

/** Network CSV export — HO staff only. */
export function canExportAgents(viewer?: SessionUser | null) {
  // Matches GET /agents/export.csv (no GPS columns, so safe for partners).
  return (
    viewer?.role === "ADMIN" ||
    viewer?.role === "OPERATIONS_MANAGER" ||
    viewer?.role === "IREMBO_PARTNER"
  );
}

export async function downloadAgentNetworkCsv(
  query: AgentExportQuery = {},
): Promise<void> {
  const url = new URL(`${API_BASE_URL}/api/v1/agents/export.csv`);
  for (const [key, value] of Object.entries(query)) {
    if (value) url.searchParams.set(key, String(value));
  }
  const res = await fetch(url.toString(), { credentials: "include" });
  if (!res.ok) throw new Error(`Export failed (${res.status})`);
  const blob = await res.blob();
  const objectUrl = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = objectUrl;
  const from = query.createdFrom ?? "all";
  const to = query.createdTo ?? "all";
  a.download = `agent-network-${from}_to_${to}.csv`;
  a.click();
  URL.revokeObjectURL(objectUrl);
}

/**
 * The API rejects empty optional strings (e.g. a 2-char minimum on `code`),
 * so blank form fields are dropped before sending.
 */
function toAgentPayload(input: AgentInput) {
  return {
    ...input,
    name: input.name.trim(),
    phone: input.phone.trim(),
    email: input.email?.trim() || undefined,
    code: input.code?.trim() || undefined,
  };
}

/** Filter facets (provinces, districts, statuses, coordinators) for list UIs. */
export function getAgentFilterOptions(): Promise<AgentFilterOptions> {
  return apiRequest<AgentFilterOptions>("/agents/filters");
}

/** Paginated agent directory. TC users are scoped to their agents server-side. */
export function getAgents(
  query: AgentQuery = {},
): Promise<Paginated<AgentRow>> {
  return apiRequestList<AgentRow>("/agents", { query: { ...query } });
}

/**
 * Agent detail with visit and assignment history.
 * Returns `null` when the agent is missing or outside the viewer's scope.
 */
export async function getAgentDetail(id: string): Promise<AgentDetail | null> {
  try {
    return await apiRequest<AgentDetail>(`/agents/${encodeURIComponent(id)}`);
  } catch (error) {
    if (error instanceof ApiError && [403, 404].includes(error.status)) {
      return null;
    }
    throw error;
  }
}

/** Convenience wrapper for forms that only need the agent record. */
export async function getAgentById(id: string): Promise<Agent | null> {
  return (await getAgentDetail(id))?.agent ?? null;
}

export type CreateAgentPortalSummary = {
  user: { id: string; email: string; name: string };
  invite: "none" | "sent" | "not_configured" | "failed";
};

export type CreateAgentMutationResult =
  | { ok: true; agent: Agent; portal?: CreateAgentPortalSummary }
  | { ok: false; error: string };

export async function createAgent(
  input: AgentInput,
): Promise<CreateAgentMutationResult> {
  try {
    const data = await apiRequest<{
      agent: Agent;
      portal?: CreateAgentPortalSummary;
    }>("/agents", {
      method: "POST",
      body: toAgentPayload(input),
    });
    return { ok: true, agent: data.agent, portal: data.portal };
  } catch (error) {
    return { ok: false, error: getErrorMessage(error) };
  }
}

export async function updateAgent(
  id: string,
  input: AgentInput,
): Promise<AgentMutationResult> {
  try {
    const data = await apiRequest<{ agent: Agent }>(
      `/agents/${encodeURIComponent(id)}`,
      { method: "PATCH", body: toAgentPayload(input) },
    );
    return { ok: true, agent: data.agent };
  } catch (error) {
    return { ok: false, error: getErrorMessage(error) };
  }
}

export function complianceTone(compliance: ComplianceTone) {
  if (compliance === "green") return "success" as const;
  if (compliance === "yellow") return "warning" as const;
  return "danger" as const;
}

export function complianceLabel(compliance: ComplianceTone) {
  if (compliance === "green") return "Compliant";
  if (compliance === "yellow") return "Due soon";
  return "Overdue";
}

/** Badge tone for network lifecycle status. */
export function agentStatusTone(status: AgentStatus) {
  if (status === "Certified") return "success" as const;
  if (status === "Inactive") return "inactive" as const;
  if (status === "ExamPending") return "warning" as const;
  if (status === "InTraining") return "info" as const;
  return "info" as const;
}

export async function pipelineAction(
  id: string,
  body: {
    action: "start_training" | "record_exam" | "certify";
    examScore?: number;
    iremboAccountCreated?: boolean;
  },
) {
  return runMutation(() =>
    apiRequest<{ agent: Agent }>(`/agents/${encodeURIComponent(id)}/pipeline`, {
      method: "POST",
      body,
    }),
  );
}

export async function reviewNetworkMember(
  id: string,
  action: "accept" | "reject",
) {
  return runMutation(() =>
    apiRequest<{ agent: Agent }>(`/agents/${encodeURIComponent(id)}/review`, {
      method: "POST",
      body: { action },
    }),
  );
}

export async function assignAgentTc(id: string, tcUserId: string) {
  return runMutation(() =>
    apiRequest<{ agent: Agent }>(
      `/agents/${encodeURIComponent(id)}/assign-tc`,
      { method: "POST", body: { tcUserId } },
    ),
  );
}

/** Create an AGENT portal login for a certified network agent and email invite. */
export function createAgentPortalAccount(id: string) {
  return runMutation(() =>
    apiRequest<{
      user: { id: string; email: string; name: string };
      invite: "none" | "sent" | "not_configured" | "failed";
    }>(`/agents/${encodeURIComponent(id)}/portal-account`, {
      method: "POST",
    }),
  );
}

export interface BulkPortalResult {
  agentId: string;
  code?: string;
  name?: string;
  outcome: "created" | "skipped" | "failed";
  message?: string;
  invite?: "none" | "sent" | "not_configured" | "failed";
}

export interface BulkPortalSummary {
  results: BulkPortalResult[];
  created: number;
  skipped: number;
  failed: number;
}

/** Create portal logins for several certified agents; each gets its own outcome. */
export function bulkCreateAgentPortalAccounts(agentIds: string[]) {
  return runMutation(() =>
    apiRequest<BulkPortalSummary>("/agents/portal-accounts/bulk", {
      method: "POST",
      body: { agentIds },
    }),
  );
}

/** Per-agent performance snapshot (visits, training, evaluations). */
export interface AgentPerformance {
  agentId: string;
  clientsRegistered: number;
  examScore: number | null;
  visits: {
    total: number;
    last30Days: number;
    lastVisitAt: string | null;
    confirmed: number;
    disputed: number;
    pending: number;
    expired: number;
    deliveryFailed: number;
    /** Share of answered visits the agent confirmed; null if none answered. */
    confirmationRatePercent: number | null;
  };
  training: AttendanceSummary;
  evaluations: {
    submitted: number;
    averagePercent: number | null;
    hasPortalAccount: boolean;
    pending: Array<{ campaignId: string; title: string; closesAt?: string }>;
    items: Array<{
      campaignId: string;
      title: string;
      scoreCorrect: number;
      scoreTotal: number;
      percent: number;
      submittedAt: string;
    }>;
  };
}

export function getAgentPerformance(id: string): Promise<AgentPerformance> {
  return apiRequest<AgentPerformance>(
    `/agents/${encodeURIComponent(id)}/performance`,
  );
}

/** Roles that see the Performance / Training / Evaluations tabs (mirrors the API). */
export function canViewAgentPerformance(viewer?: SessionUser | null) {
  return (
    viewer?.role === "ADMIN" ||
    viewer?.role === "OPERATIONS_MANAGER" ||
    viewer?.role === "MD_VIEWER" ||
    viewer?.role === "TERRITORY_COORDINATOR" ||
    viewer?.role === "IREMBO_PARTNER"
  );
}

export type PerformanceReportSortBy =
  | "name"
  | "visits"
  | "confirmationRate"
  | "attendanceRate"
  | "evalAverage"
  | "clients";

export interface PerformanceReportQuery {
  page?: number;
  pageSize?: number;
  search?: string;
  province?: string;
  district?: string;
  status?: string;
  tcUserId?: string;
  visitFrom?: string;
  visitTo?: string;
  sortBy?: PerformanceReportSortBy;
  sortDir?: "asc" | "desc";
}

export interface AgentPerformanceRow {
  agentId: string;
  code: string;
  name: string;
  status: string;
  province: string;
  district: string;
  tcName: string;
  clientsRegistered: number;
  examScore: number | null;
  visits: {
    total: number;
    confirmed: number;
    disputed: number;
    pending: number;
    confirmationRatePercent: number | null;
  };
  attendanceRatePercent: number | null;
  attendanceAttended: number;
  attendanceMissed: number;
  evaluationAveragePercent: number | null;
  evaluationCount: number;
}

export interface PerformanceReport {
  summary: {
    agentCount: number;
    certifiedCount: number;
    totalVisits: number;
    totalClients: number;
    averageConfirmationRatePercent: number | null;
    averageAttendanceRatePercent: number | null;
    averageEvaluationPercent: number | null;
    truncated: boolean;
  };
  data: AgentPerformanceRow[];
  meta: {
    page: number;
    pageSize: number;
    total: number;
    totalPages: number;
  };
}

/** Network-wide agent performance for Irembo / HO (TCs see their agents only). */
export function getPerformanceReport(
  query: PerformanceReportQuery = {},
): Promise<PerformanceReport> {
  return apiRequest<PerformanceReport>("/agents/performance-report", {
    query: { ...query },
  });
}

export async function downloadPerformanceReportCsv(
  query: PerformanceReportQuery = {},
): Promise<void> {
  const url = new URL(`${API_BASE_URL}/api/v1/agents/performance-report.csv`);
  for (const [key, value] of Object.entries(query)) {
    if (value !== undefined && value !== "") {
      url.searchParams.set(key, String(value));
    }
  }
  const res = await fetch(url.toString(), { credentials: "include" });
  if (!res.ok) throw new Error(`Export failed (${res.status})`);
  const blob = await res.blob();
  const objectUrl = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = objectUrl;
  const from = query.visitFrom ?? "all";
  const to = query.visitTo ?? "all";
  a.download = `agent-performance-${from}_to_${to}.csv`;
  a.click();
  URL.revokeObjectURL(objectUrl);
}

/** Default readiness checklist used to prefill the "new agent" form. */
export const DEFAULT_AGENT_SERVICES: AgentServices = {
  iremboTools: true,
  insuranceTools: true,
  telecomTools: true,
  bkTools: false,
  smartphone: true,
  printer: true,
  internetAvailable: true,
  internetType: "Solektra Telecom",
  brandingVisible: true,
  trainedOnServices: true,
  activelySelling: true,
  cleanCookingTools: false,
  starlinkReady: false,
};

import { API_BASE_URL, apiRequest } from "@/lib/http/client";
import { apiRequestList } from "@/lib/http/list";
import { runMutation, type MutationResult } from "@/lib/http/mutation";
import type { FormTab } from "@/lib/api/form-templates";
import type { Paginated } from "@/types";

export type EvaluationStatus = "draft" | "open" | "closed";

export interface EvaluationSubmissionSummary {
  id: string;
  scoreCorrect: number;
  scoreTotal: number;
  percent: number;
  submittedAt: string;
}

export interface EvaluationCampaign {
  id: string;
  title: string;
  description?: string;
  templateVersionId: string;
  status: EvaluationStatus;
  externalLink?: string;
  opensAt?: string;
  closesAt?: string;
  publishedAt?: string;
  createdByUserId: string;
  createdAt: string;
  updatedAt: string;
  submissionCount?: number;
  averagePercent?: number | null;
  expectedAgents?: number;
  completionRate?: number | null;
  templateVersion?: {
    id: string;
    version: number;
    publishedAt?: string;
    templateTitle?: string;
  };
  tabs?: FormTab[];
  mySubmission?: EvaluationSubmissionSummary | null;
}

export interface EvaluationOverview {
  openCampaigns: number;
  closedCampaigns: number;
  totalSubmissions: number;
  averagePercent: number | null;
  expectedCertifiedAgents?: number;
  gradeDistribution?: Record<string, number>;
  recent: EvaluationCampaign[];
}

export interface AgentEvaluationListItem {
  id: string;
  title: string;
  description?: string;
  status: EvaluationStatus;
  externalLink?: string;
  publishedAt?: string;
  closesAt?: string;
  mySubmission: EvaluationSubmissionSummary | null;
  canSubmit: boolean;
}

export interface EvaluationResults {
  campaign: EvaluationCampaign;
  questions: Array<{
    id: string;
    tabId: string;
    tabTitle: string;
    type: string;
    label: string;
    options?: string[];
    correctOption?: string;
    correctOptions?: string[];
    points: number;
    /** True when the question has an answer key. */
    graded: boolean;
    correctCount?: number;
    /** % of participants who answered this question correctly. */
    correctRate?: number;
  }>;
  participants: Array<{
    id: string;
    agentUserId: string;
    agentId?: string;
    agentCode?: string;
    agentName: string;
    email: string;
    scoreCorrect: number;
    scoreTotal: number;
    percent: number;
    submittedAt: string;
    freeText: Record<string, unknown>;
    answers: Record<string, unknown>;
  }>;
  expectedAgents?: number;
  notSubmittedCount?: number;
  completionRate?: number | null;
  gradeDistribution?: Record<string, number>;
  notSubmitted?: Array<{
    agentUserId: string;
    agentName: string;
    agentCode?: string;
    email: string;
  }>;
  meta: {
    page: number;
    pageSize: number;
    total: number;
    totalPages: number;
  };
}

export function getEvaluationOverview(): Promise<EvaluationOverview> {
  return apiRequest<EvaluationOverview>("/evaluations/overview");
}

export function listEvaluations(query?: {
  status?: EvaluationStatus;
  page?: number;
  pageSize?: number;
}): Promise<Paginated<EvaluationCampaign>> {
  return apiRequestList<EvaluationCampaign>("/evaluations", { query });
}

export function getEvaluation(id: string): Promise<EvaluationCampaign> {
  return apiRequest<EvaluationCampaign>(
    `/evaluations/${encodeURIComponent(id)}`,
  );
}

export function getEvaluationResults(
  id: string,
  query?: { page?: number; pageSize?: number },
): Promise<EvaluationResults> {
  return apiRequest<EvaluationResults>(
    `/evaluations/${encodeURIComponent(id)}/results`,
    { query },
  );
}

export function createEvaluation(input: {
  title: string;
  description?: string;
  externalLink?: string;
  tabs: FormTab[];
}): Promise<MutationResult<EvaluationCampaign>> {
  return runMutation(() =>
    apiRequest<EvaluationCampaign>("/evaluations", {
      method: "POST",
      body: input,
    }),
  );
}

/** Edit a draft evaluation (questions can no longer change once published). */
export function updateEvaluation(
  id: string,
  input: {
    title?: string;
    description?: string | null;
    externalLink?: string | null;
    tabs?: FormTab[];
  },
): Promise<MutationResult<EvaluationCampaign>> {
  return runMutation(() =>
    apiRequest<EvaluationCampaign>(`/evaluations/${encodeURIComponent(id)}`, {
      method: "PATCH",
      body: input,
    }),
  );
}

/** Copy an evaluation (with its questions) into a new draft. */
export function duplicateEvaluation(
  id: string,
): Promise<MutationResult<EvaluationCampaign>> {
  return runMutation(() =>
    apiRequest<EvaluationCampaign>(
      `/evaluations/${encodeURIComponent(id)}/duplicate`,
      { method: "POST" },
    ),
  );
}

export async function downloadEvaluationResultsCsv(id: string): Promise<void> {
  const url = `${API_BASE_URL}/api/v1/evaluations/${encodeURIComponent(id)}/results.csv`;
  const res = await fetch(url, { credentials: "include" });
  if (!res.ok) throw new Error(`Export failed (${res.status})`);
  const blob = await res.blob();
  const objectUrl = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = objectUrl;
  a.download = `evaluation-${id}-results.csv`;
  a.click();
  URL.revokeObjectURL(objectUrl);
}

export function publishEvaluation(
  id: string,
): Promise<MutationResult<EvaluationCampaign>> {
  return runMutation(() =>
    apiRequest<EvaluationCampaign>(
      `/evaluations/${encodeURIComponent(id)}/publish`,
      { method: "POST" },
    ),
  );
}

export function closeEvaluation(
  id: string,
): Promise<MutationResult<EvaluationCampaign>> {
  return runMutation(() =>
    apiRequest<EvaluationCampaign>(
      `/evaluations/${encodeURIComponent(id)}/close`,
      { method: "POST" },
    ),
  );
}

export function reopenEvaluation(
  id: string,
): Promise<MutationResult<EvaluationCampaign>> {
  return runMutation(() =>
    apiRequest<EvaluationCampaign>(
      `/evaluations/${encodeURIComponent(id)}/reopen`,
      { method: "POST" },
    ),
  );
}

export function listMyEvaluations(): Promise<AgentEvaluationListItem[]> {
  return apiRequest<AgentEvaluationListItem[]>("/evaluations/me");
}

export function getMyEvaluation(id: string): Promise<EvaluationCampaign> {
  return apiRequest<EvaluationCampaign>(
    `/evaluations/me/${encodeURIComponent(id)}`,
  );
}

export function submitMyEvaluation(
  id: string,
  answers: Record<string, string | string[] | boolean | number | null>,
): Promise<
  MutationResult<{
    id: string;
    scoreCorrect: number;
    scoreTotal: number;
    percent: number;
    gradeLetter?: string;
    gradeLabel?: string;
    submittedAt: string;
    message: string;
  }>
> {
  return runMutation(() =>
    apiRequest(`/evaluations/me/${encodeURIComponent(id)}/submit`, {
      method: "POST",
      body: { answers },
    }),
  );
}

import { apiRequest } from "@/lib/http/client";
import { apiRequestList } from "@/lib/http/list";
import { runMutation, type MutationResult } from "@/lib/http/mutation";
import type { Paginated, SessionUser } from "@/types";

export type BroadcastCampaignStatus =
  | "draft"
  | "queued"
  | "processing"
  | "completed"
  | "failed"
  | "cancelled";

export interface BroadcastCampaign {
  id: string;
  subject: string;
  templateKey: string;
  audienceFilter: unknown;
  month: string;
  status: BroadcastCampaignStatus;
  totalRecipients: number;
  sentCount: number;
  failedCount: number;
  skippedCount: number;
  startedAt?: string;
  completedAt?: string;
  createdAt: string;
  createdBy: { id: string; name: string; email: string };
}

export interface BroadcastDelivery {
  id: string;
  toEmail: string;
  status: string;
  attempts: number;
  errorMessage?: string;
  sentAt?: string;
  toUser: { id: string; name: string };
}

export interface BroadcastPreview {
  coa: {
    id: string;
    name: string;
    email: string;
    workingDistrict?: string;
  };
  subject: string;
  text: string;
  html: string;
  snapshot: {
    overallPercent: number;
    metricsMet: number;
    metricsTotal: number;
    metrics: Array<{
      label: string;
      actual: number;
      target: number;
      percent: number;
      met: boolean;
    }>;
  };
}

export function canManageBroadcasts(viewer?: SessionUser | null) {
  return (
    viewer?.role === "ADMIN" || viewer?.role === "OPERATIONS_MANAGER"
  );
}

export function listBroadcasts(query: {
  page?: number;
  pageSize?: number;
} = {}): Promise<Paginated<BroadcastCampaign>> {
  return apiRequestList<BroadcastCampaign>("/broadcasts", { query });
}

export function previewBroadcast(input: {
  month: string;
  coaUserId?: string;
  subject?: string;
}): Promise<BroadcastPreview> {
  return apiRequest<BroadcastPreview>("/broadcasts/preview", {
    method: "POST",
    body: input,
  });
}

export function createBroadcast(input: {
  month: string;
  subject?: string;
  sendNow?: boolean;
  audienceFilter?: {
    roles?: ["COMMUNITY_OPPORTUNITY_ASSOCIATE"];
    status?: "active";
    district?: string;
  };
}): Promise<MutationResult<BroadcastCampaign>> {
  return runMutation(() =>
    apiRequest<BroadcastCampaign>("/broadcasts", {
      method: "POST",
      body: input,
    }),
  );
}

export function getBroadcast(
  id: string,
): Promise<BroadcastCampaign & { deliveries: BroadcastDelivery[] }> {
  return apiRequest(`/broadcasts/${encodeURIComponent(id)}`);
}

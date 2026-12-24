import { API_BASE_URL, apiRequest } from "@/lib/http/client";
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

export type AudiencePresetKey =
  | "active_coas"
  | "coa_zero_performance"
  | "coa_positive_performance"
  | "coa_at_risk"
  | "coa_below_percent"
  | "coa_above_percent"
  | "coa_percent_range"
  | "active_tcs"
  | "active_admins"
  | "certified_agents"
  | "all_active_users"
  | "selected_users";

export type AudiencePresetGroup = "performance" | "roles" | "directory";

export interface AudienceFilter {
  preset: AudiencePresetKey;
  userIds?: string[];
  /** Overall COA % strictly below this (coa_below_percent), or inclusive upper bound (coa_percent_range). */
  maxPercent?: number;
  /** Overall COA % strictly above this (coa_above_percent), or inclusive lower bound (coa_percent_range). */
  minPercent?: number;
}

export interface BroadcastPlaceholder {
  key: string;
  label: string;
  example: string;
}

export interface AudiencePresetMeta {
  key: AudiencePresetKey;
  label: string;
  description: string;
  needsMonth: boolean;
  allowsUserPick: boolean;
  needsPercentThreshold?: boolean;
  percentBound?: "below" | "above" | "range";
  group?: AudiencePresetGroup;
}

export interface BroadcastEmailTemplate {
  key: string;
  label: string;
  description: string;
  category: "performance" | "warning" | "general";
  suggestedAudience: AudiencePresetKey;
  subject: string;
  body: string;
}

export interface BroadcastMeta {
  placeholders: BroadcastPlaceholder[];
  audiencePresets: AudiencePresetMeta[];
  templates: BroadcastEmailTemplate[];
  defaultTemplateKey: string;
  /** @deprecated prefer templates */
  defaultSubject: string;
  defaultBody: string;
}

export interface BroadcastSelectableUser {
  id: string;
  name: string;
  email: string;
  role: string;
  roleLabel: string;
  workingDistrict?: string;
}

export type BroadcastPeriodType = "month" | "week";

export interface BroadcastPeriodInput {
  periodType: BroadcastPeriodType;
  month?: string;
  week?: string;
}

export interface BroadcastAttachment {
  id: string;
  fileName: string;
  contentType: string;
  sizeBytes: number;
  createdAt: string;
}

export type BroadcastHeaderImageMode = "none" | "holiday" | "custom";

export interface BroadcastCampaign {
  id: string;
  subject: string;
  bodyTemplate: string;
  templateKey: string;
  templateLabel?: string;
  audienceFilter: AudienceFilter | unknown;
  month: string;
  periodType?: BroadcastPeriodType;
  week?: string;
  headerImageMode?: BroadcastHeaderImageMode;
  headerImage?: BroadcastAttachment;
  ccEmails?: string[];
  status: BroadcastCampaignStatus;
  totalRecipients: number;
  sentCount: number;
  failedCount: number;
  skippedCount: number;
  startedAt?: string;
  completedAt?: string;
  createdAt: string;
  createdBy: { id: string; name: string; email: string };
  attachments?: BroadcastAttachment[];
}

export interface BroadcastDelivery {
  id: string;
  toEmail: string;
  subject: string;
  status: string;
  attempts: number;
  errorMessage?: string;
  sentAt?: string;
  body?: string;
  recipientRole?: string;
  toUser: { id: string; name: string; role: string };
}

export interface BroadcastPreview {
  recipient: {
    id: string;
    name: string;
    email: string;
    role: string;
    workingDistrict?: string;
  };
  audienceCount: number;
  subject: string;
  text: string;
  html: string;
  vars: Record<string, string>;
}

export interface AudienceResolveResult {
  count: number;
  sample: Array<{
    id: string;
    name: string;
    email: string;
    role: string;
    workingDistrict?: string;
  }>;
}

export function canManageBroadcasts(viewer?: SessionUser | null) {
  return (
    viewer?.role === "ADMIN" ||
    viewer?.role === "OPERATIONS_MANAGER" ||
    viewer?.role === "IREMBO_PARTNER"
  );
}

export function getBroadcastMeta(): Promise<BroadcastMeta> {
  return apiRequest<BroadcastMeta>("/broadcasts/meta");
}

export function listBroadcastUsers(): Promise<BroadcastSelectableUser[]> {
  return apiRequest<BroadcastSelectableUser[]>("/broadcasts/users");
}

export function listBroadcasts(query: {
  page?: number;
  pageSize?: number;
} = {}): Promise<Paginated<BroadcastCampaign>> {
  return apiRequestList<BroadcastCampaign>("/broadcasts", { query });
}

export function resolveBroadcastAudience(
  input: BroadcastPeriodInput & {
    audienceFilter: AudienceFilter;
  },
): Promise<AudienceResolveResult> {
  return apiRequest<AudienceResolveResult>("/broadcasts/resolve-audience", {
    method: "POST",
    body: input,
  });
}

export function previewBroadcast(
  input: BroadcastPeriodInput & {
    subject: string;
    bodyTemplate: string;
    audienceFilter?: AudienceFilter;
    previewUserId?: string;
    headerImageMode?: BroadcastHeaderImageMode;
    headerImageId?: string;
  },
): Promise<BroadcastPreview> {
  return apiRequest<BroadcastPreview>("/broadcasts/preview", {
    method: "POST",
    body: input,
  });
}

export function uploadBroadcastAttachment(
  file: File,
): Promise<MutationResult<BroadcastAttachment>> {
  const body = new FormData();
  body.append("file", file);
  return runMutation(() =>
    apiRequest<BroadcastAttachment>("/broadcasts/attachments", {
      method: "POST",
      body,
    }),
  );
}

export function createBroadcast(
  input: BroadcastPeriodInput & {
    subject: string;
    bodyTemplate: string;
    templateKey?: string;
    audienceFilter: AudienceFilter;
    attachmentIds?: string[];
    headerImageMode?: BroadcastHeaderImageMode;
    headerImageId?: string;
    previewUserId?: string;
    ccEmails?: string[];
    sendNow?: boolean;
  },
): Promise<MutationResult<BroadcastCampaign>> {
  return runMutation(() =>
    apiRequest<BroadcastCampaign>("/broadcasts", {
      method: "POST",
      body: input,
    }),
  );
}

export function getBroadcast(id: string): Promise<BroadcastCampaign> {
  return apiRequest(`/broadcasts/${encodeURIComponent(id)}`);
}

export function listBroadcastDeliveries(
  campaignId: string,
  query: { page?: number; pageSize?: number } = {},
): Promise<Paginated<BroadcastDelivery>> {
  return apiRequestList<BroadcastDelivery>(
    `/broadcasts/${encodeURIComponent(campaignId)}/deliveries`,
    { query },
  );
}

export async function downloadBroadcastDeliveriesCsv(
  campaignId: string,
): Promise<void> {
  const url = `${API_BASE_URL}/api/v1/broadcasts/${encodeURIComponent(campaignId)}/deliveries.csv`;
  const res = await fetch(url, { credentials: "include" });
  if (!res.ok) throw new Error(`Export failed (${res.status})`);
  const blob = await res.blob();
  const objectUrl = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = objectUrl;
  a.download = `broadcast-${campaignId}-deliveries.csv`;
  a.click();
  URL.revokeObjectURL(objectUrl);
}

export function processBroadcast(
  id: string,
): Promise<MutationResult<BroadcastCampaign>> {
  return runMutation(() =>
    apiRequest<BroadcastCampaign>(
      `/broadcasts/${encodeURIComponent(id)}/process`,
      { method: "POST" },
    ),
  );
}

export function audienceFilterLabel(
  filter: AudienceFilter | unknown,
  presets: AudiencePresetMeta[] = [],
): string {
  if (!filter || typeof filter !== "object") return "Custom audience";
  const preset = (filter as AudienceFilter).preset;
  const meta = presets.find((p) => p.key === preset);
  if (meta) {
    const f = filter as AudienceFilter;
    if (preset === "selected_users") {
      const count = f.userIds?.length ?? 0;
      return `${meta.label} (${count})`;
    }
    if (preset === "coa_below_percent" && f.maxPercent != null) {
      return `${meta.label} (< ${f.maxPercent}%)`;
    }
    if (preset === "coa_above_percent" && f.minPercent != null) {
      return `${meta.label} (> ${f.minPercent}%)`;
    }
    if (
      preset === "coa_percent_range" &&
      f.minPercent != null &&
      f.maxPercent != null
    ) {
      return f.minPercent === f.maxPercent
        ? `${meta.label} (${f.minPercent}%)`
        : `${meta.label} (${f.minPercent}%–${f.maxPercent}%)`;
    }
    return meta.label;
  }
  return preset ? String(preset).replace(/_/g, " ") : "Custom audience";
}

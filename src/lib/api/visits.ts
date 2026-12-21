import { apiRequest } from "@/lib/http/client";
import { apiRequestList } from "@/lib/http/list";
import {
  apiRequestOrNull,
  runMutation,
  stripBlankValues,
  type MutationResult,
} from "@/lib/http/mutation";
import type {
  Agent,
  Coordinates,
  ListQuery,
  Paginated,
  ServiceLine,
  SessionUser,
  SmsConfirmationStatus,
  Visit,
  VisitBrandingChecklist,
  VisitPurpose,
  VisitValidation,
} from "@/types";

export type VisitFormChecklist = {
  kind: "form";
  templateVersionId: string;
  answers: Record<string, string | string[] | boolean | number | null>;
  labels?: Record<string, string>;
};

export type VisitChecklistPayload = VisitBrandingChecklist | VisitFormChecklist;

export interface VisitQuery extends ListQuery {
  tcUserId?: string;
  agentId?: string;
  validation?: VisitValidation;
  confirmation?: SmsConfirmationStatus;
  purpose?: VisitPurpose;
}

export interface VisitListItem extends Visit {
  agentName: string;
  agentCode: string;
  agentDistrict: string;
  tcName: string;
}

export interface VisitDetail extends VisitListItem {
  agent: Agent;
  fraudFlags: Array<{
    id: string;
    type: string;
    severity: "low" | "medium" | "high";
    status: "open" | "escalated" | "resolved" | "dismissed";
    detectedAt: string;
    notes?: string;
  }>;
  gpsThresholdMeters: number;
}

export interface VisitFilterOptions {
  agents: Array<{ id: string; name: string; code: string }>;
  coordinators: Array<{ id: string; name: string }>;
  purposes: VisitPurpose[];
  validations: VisitValidation[];
  confirmations: SmsConfirmationStatus[];
  gpsThresholdMeters: number;
}

/** Storage reference returned by the photo upload endpoint. */
export interface UploadedVisitPhoto {
  storageKey: string;
  fileName: string;
  contentType: string;
  sizeBytes: number;
}

export interface VisitCaptureInput {
  agentId: string;
  /** Optional — API defaults to "Agent Visit" when omitted. */
  purpose?: VisitPurpose;
  startedAt: string;
  endedAt: string;
  /** The API recomputes distance vs the agent's registered location. */
  location: Coordinates;
  activities: string;
  outcome: string;
  challenges?: string;
  supportNeeded?: string;
  checklist: VisitChecklistPayload;
  photos: UploadedVisitPhoto[];
  deviceInfo?: string;
  serviceLines?: ServiceLine[];
}

/** UI hint only — the API enforces the real permission. */
export function canCaptureVisits(viewer?: SessionUser | null) {
  return viewer?.role === "TERRITORY_COORDINATOR" || viewer?.role === "ADMIN";
}

export function canViewAllVisits(viewer?: SessionUser | null) {
  return (
    viewer?.role === "ADMIN" ||
    viewer?.role === "OPERATIONS_MANAGER" ||
    viewer?.role === "MD_VIEWER"
  );
}

/** Agents, coordinators, enum values and the GPS threshold for visit UIs. */
export function getVisitFilterOptions(): Promise<VisitFilterOptions> {
  return apiRequest("/visits/filters");
}

/** Paginated visits; TC users only receive their own visits. */
export function getVisits(
  query: VisitQuery = {},
): Promise<Paginated<VisitListItem>> {
  return apiRequestList<VisitListItem>("/visits", { query: { ...query } });
}

/** Visit with agent snapshot, fraud flags and signed photo URLs; `null` if missing/out of scope. */
export function getVisitDetail(id: string): Promise<VisitDetail | null> {
  return apiRequestOrNull<VisitDetail>(`/visits/${encodeURIComponent(id)}`);
}

/** Uploads one evidence photo and returns the storage reference for `createVisit`. */
export function uploadVisitPhoto(
  file: File,
): Promise<MutationResult<UploadedVisitPhoto>> {
  const body = new FormData();
  body.append("photo", file);
  return runMutation(() =>
    apiRequest<UploadedVisitPhoto>("/visits/photos", { method: "POST", body }),
  );
}

/**
 * Submits a visit. `idempotencyKey` makes retries (double tap, flaky network)
 * return the original visit instead of creating a duplicate.
 */
export function createVisit(
  input: VisitCaptureInput,
  idempotencyKey: string,
): Promise<MutationResult<Visit>> {
  return runMutation(async () => {
    const data = await apiRequest<{ visit: Visit }>("/visits", {
      method: "POST",
      body: stripBlankValues(input),
      headers: { "Idempotency-Key": idempotencyKey },
    });
    return data.visit;
  });
}

/** Visits for the signed-in agent portal account. */
export function listMyVisits(): Promise<VisitListItem[]> {
  return apiRequest<VisitListItem[]>("/visits/mine");
}

/** Agent confirms or disputes a pending visit. */
export function respondToMyVisit(
  id: string,
  decision: "confirmed" | "disputed",
  note?: string,
): Promise<MutationResult<VisitListItem>> {
  return runMutation(async () => {
    const data = await apiRequest<{ visit: VisitListItem }>(
      `/visits/${encodeURIComponent(id)}/confirm`,
      { method: "POST", body: { decision, note: note?.trim() || undefined } },
    );
    return data.visit;
  });
}

export interface VisitConfirmPreview {
  visitId: string;
  purpose: string;
  visitedAt: string;
  durationMinutes: number;
  activities: string;
  tcName: string;
  agentName: string;
  confirmationStatus: VisitListItem["confirmationStatus"];
  canRespond: boolean;
}

/** Public signed-link preview (no login). */
export function getVisitConfirmPreview(
  token: string,
): Promise<VisitConfirmPreview> {
  return apiRequest<VisitConfirmPreview>(
    `/public/visit-confirm/${encodeURIComponent(token)}`,
  );
}

/** Public signed-link confirm/dispute (no login). */
export function respondViaVisitConfirmLink(
  token: string,
  input: { decision: "confirmed" | "disputed"; note?: string },
): Promise<MutationResult<VisitConfirmPreview>> {
  return runMutation(() =>
    apiRequest<VisitConfirmPreview>(
      `/public/visit-confirm/${encodeURIComponent(token)}`,
      { method: "POST", body: input },
    ),
  );
}

/** Staff: resend the signed confirmation email. */
export function resendVisitConfirmation(id: string) {
  return runMutation(() =>
    apiRequest<{
      outcome: "sent" | "logged" | "no_email" | "failed";
      visit: VisitListItem;
    }>(`/visits/${encodeURIComponent(id)}/resend-confirmation`, {
      method: "POST",
    }),
  );
}

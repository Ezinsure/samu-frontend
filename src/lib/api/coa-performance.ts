import {
  API_BASE_URL,
  apiRequest,
  apiRequestEnvelope,
} from "@/lib/http/client";
import { runMutation } from "@/lib/http/mutation";
import type { CoaMetric } from "@/lib/api/coa-metrics";
import type { DocumentViewerSource } from "@/components/shared/document-viewer";

export interface CoaProgressRow {
  metric: CoaMetric;
  actual: number;
  /** Structured client rows included in actual (client_rows metrics). */
  clients?: number;
  /**
   * File-only evidence from before client details were required.
   * Still counted in actual; UI should explain rather than list clients.
   */
  legacyFiles?: number;
  /** Present for Ezinsure applicants (logged vs verified side by side). */
  verified?: number | null;
  /** Present for BK accounts — applications still missing account number. */
  incomplete?: number | null;
  target: number;
  remaining: number;
  percent: number;
  met: boolean;
}

export interface CoaProgress {
  month: string;
  /** True for Admin / Ops Manager — they log walk-ins without personal targets. */
  officeMode?: boolean;
  rows: CoaProgressRow[];
}

export type CoaEvidenceCompletionStatus = "complete" | "incomplete";

export interface CoaEvidenceClient {
  id: string;
  fullName: string;
  phone?: string;
  email?: string;
  nidNumber?: string;
  accountRef?: string;
  simNumber?: string;
  variantKey?: string;
  data?: Record<string, unknown>;
  gpsLat?: number;
  gpsLng?: number;
  gpsPhotoKey?: string;
  stockUnitIds?: string[];
  completionStatus?: CoaEvidenceCompletionStatus;
  customerReturnedAt?: string;
  customerReturnReason?: string;
  createdAt: string;
}

export interface CoaPerformanceEntry {
  id: string;
  metricId: string;
  metricKey?: string;
  metricLabel?: string;
  evidenceType?: string;
  month: string;
  notes?: string;
  loggedAt: string;
  createdAt: string;
  clients: CoaEvidenceClient[];
  files: Array<{
    id: string;
    originalName: string;
    contentType: string;
    sizeBytes: number;
    createdAt: string;
  }>;
  clientCount: number;
  fileCount: number;
}

export type ClientRowInput = {
  fullName?: string;
  phone?: string;
  email?: string;
  nidNumber?: string;
  accountRef?: string;
  simNumber?: string;
  province?: string;
  district?: string;
  sector?: string;
  cell?: string;
  variantKey?: string;
  data?: Record<string, unknown>;
  gpsLat?: number;
  gpsLng?: number;
  gpsPhotoKey?: string;
  stockUnitIds?: string[];
};

export function getMyCoaProgress(month?: string): Promise<CoaProgress> {
  return apiRequest<CoaProgress>("/coa-performance/me", {
    query: { month },
  });
}

export function listCoaEntries(opts?: {
  month?: string;
  monthFrom?: string;
  monthTo?: string;
  metricKey?: string;
}): Promise<CoaPerformanceEntry[]> {
  return apiRequest<CoaPerformanceEntry[]>("/coa-performance/entries", {
    query: {
      month: opts?.month,
      monthFrom: opts?.monthFrom,
      monthTo: opts?.monthTo,
      metricKey: opts?.metricKey,
    },
  });
}

export interface CoaIremboRecruit {
  id: string;
  code: string;
  name: string;
  phone: string;
  email?: string;
  status: string;
  reviewStatus: string;
  district: string;
  sector: string;
  source: "invite_link" | "coa_logged";
  createdAt: string;
}

/** Auto-counted Irembo recruits for Logged evidence (read-only). */
export function listCoaIremboRecruits(opts?: {
  month?: string;
  monthFrom?: string;
  monthTo?: string;
}): Promise<CoaIremboRecruit[]> {
  return apiRequest<CoaIremboRecruit[]>("/coa-performance/irembo-recruits", {
    query: {
      month: opts?.month,
      monthFrom: opts?.monthFrom,
      monthTo: opts?.monthTo,
    },
  });
}

export function createCoaEntry(input: {
  metricKey: string;
  month: string;
  notes?: string;
  variantKey?: string;
  clients?: ClientRowInput[];
}) {
  return runMutation(() =>
    apiRequest<CoaPerformanceEntry>("/coa-performance/entries", {
      method: "POST",
      body: input,
    }),
  );
}

/** Upload a GPS map screenshot for HBB/OBB logging; returns storage key. */
export function uploadCoaGpsPhoto(file: File) {
  const body = new FormData();
  body.append("file", file);
  return runMutation(() =>
    apiRequest<{
      storageKey: string;
      contentType: string;
      sizeBytes: number;
    }>("/coa-performance/gps-photos", {
      method: "POST",
      body,
    }),
  );
}

/** Upload a client document (National ID scan, signed agreement, etc.). */
export function uploadCoaClientDoc(file: File) {
  const body = new FormData();
  body.append("file", file);
  return runMutation(() =>
    apiRequest<{
      storageKey: string;
      originalName: string;
      contentType: string;
      sizeBytes: number;
    }>("/coa-performance/client-docs", {
      method: "POST",
      body,
    }),
  );
}

export async function getCoaClientDocUrl(
  storageKey: string,
): Promise<DocumentViewerSource> {
  const data = await apiRequest<{
    storageKey: string;
    url: string;
  }>("/coa-performance/client-docs/view", {
    query: { storageKey },
  });
  const name = storageKey.split("/").pop() ?? "document";
  const lower = name.toLowerCase();
  const contentType = lower.endsWith(".pdf")
    ? "application/pdf"
    : lower.endsWith(".png")
      ? "image/png"
      : lower.endsWith(".webp")
        ? "image/webp"
        : "image/jpeg";
  return {
    url: data.url,
    originalName: name,
    contentType,
  };
}

export async function getCoaGpsPhotoUrl(
  clientId: string,
): Promise<{ url: string }> {
  return apiRequest<{ id: string; url: string; storageKey: string }>(
    `/coa-performance/clients/${encodeURIComponent(clientId)}/gps-photo`,
  );
}

export function deleteCoaEntry(id: string) {
  return runMutation(() =>
    apiRequest<{ deleted: boolean }>(
      `/coa-performance/entries/${encodeURIComponent(id)}`,
      { method: "DELETE" },
    ),
  );
}

export function deleteCoaClient(id: string) {
  return runMutation(() =>
    apiRequest<{ deleted: boolean }>(
      `/coa-performance/clients/${encodeURIComponent(id)}`,
      { method: "DELETE" },
    ),
  );
}

export function uploadCoaEvidenceFile(input: {
  metricKey: string;
  month: string;
  notes?: string;
  file: File;
}) {
  const body = new FormData();
  body.append("file", input.file);
  body.append("metricKey", input.metricKey);
  body.append("month", input.month);
  if (input.notes) body.append("notes", input.notes);
  return runMutation(() =>
    apiRequest<CoaPerformanceEntry>("/coa-performance/evidence-files", {
      method: "POST",
      body,
    }),
  );
}

export async function getCoaEvidenceFileUrl(
  fileId: string,
): Promise<DocumentViewerSource> {
  const data = await apiRequest<{
    id: string;
    url: string;
    originalName: string;
    contentType: string;
    sizeBytes: number;
  }>(`/coa-performance/files/${encodeURIComponent(fileId)}/url`);
  return {
    url: data.url,
    originalName: data.originalName,
    contentType: data.contentType,
  };
}

export function deleteCoaEvidenceFile(id: string) {
  return runMutation(() =>
    apiRequest<{ deleted: boolean }>(
      `/coa-performance/files/${encodeURIComponent(id)}`,
      { method: "DELETE" },
    ),
  );
}

export interface AdminCoaReportRow {
  coa: {
    id: string;
    name: string;
    email: string;
    phone?: string;
    workingDistrict?: string;
  };
  progress: CoaProgressRow[];
  metricsMet: number;
  metricsTotal: number;
  overallPercent: number;
}

export interface AdminCoaMonthReport {
  month: string;
  metrics: CoaMetric[];
  rows: AdminCoaReportRow[];
  totals: { coaCount: number; averageOverallPercent: number };
}

export interface AdminCoaDetail {
  month: string;
  coa: {
    id: string;
    name: string;
    email: string;
    phone?: string;
    workingDistrict?: string;
    workingProvince?: string;
  };
  progress: CoaProgressRow[];
  entries: CoaPerformanceEntry[];
}

export function getAdminCoaMonthReport(
  month?: string,
): Promise<AdminCoaMonthReport> {
  return apiRequest<AdminCoaMonthReport>("/coa-performance/admin/report", {
    query: { month },
  });
}

export function getAdminCoaDetail(
  coaUserId: string,
  month?: string,
): Promise<AdminCoaDetail> {
  return apiRequest<AdminCoaDetail>(
    `/coa-performance/admin/coas/${encodeURIComponent(coaUserId)}`,
    { query: { month } },
  );
}

export async function downloadAdminCoaReportCsv(month: string): Promise<void> {
  const url = new URL(
    `${API_BASE_URL}/api/v1/coa-performance/admin/report.csv`,
  );
  url.searchParams.set("month", month);
  const res = await fetch(url.toString(), { credentials: "include" });
  if (!res.ok) throw new Error(`Export failed (${res.status})`);
  const blob = await res.blob();
  const objectUrl = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = objectUrl;
  a.download = `coa-performance-${month}.csv`;
  a.click();
  URL.revokeObjectURL(objectUrl);
}

export interface AdminEvidenceClientRow {
  id: string;
  fullName: string;
  phone?: string;
  email?: string;
  nidNumber?: string;
  accountRef?: string;
  simNumber?: string;
  variantKey?: string;
  completionStatus: CoaEvidenceCompletionStatus;
  createdAt: string;
  metricKey: string;
  metricLabel: string;
  month: string;
  coa: {
    id: string;
    name: string;
    email: string;
    workingDistrict?: string;
  };
  district?: string;
  contractStorageKeys: string[];
  data?: Record<string, unknown>;
}

export function listAdminEvidence(query: {
  page?: number;
  pageSize?: number;
  month?: string;
  metricKey?: string;
  variantKey?: string;
  completionStatus?: CoaEvidenceCompletionStatus;
  coaUserId?: string;
  district?: string;
  search?: string;
}): Promise<{
  data: AdminEvidenceClientRow[];
  meta: {
    page: number;
    pageSize: number;
    total: number;
    totalPages: number;
    month?: string;
  };
}> {
  return apiRequestEnvelope("/coa-performance/admin/evidence", {
    query,
  });
}

export async function downloadAdminEvidenceCsv(query: {
  month?: string;
  metricKey?: string;
  variantKey?: string;
  completionStatus?: CoaEvidenceCompletionStatus;
  coaUserId?: string;
  district?: string;
  search?: string;
}): Promise<void> {
  const url = new URL(
    `${API_BASE_URL}/api/v1/coa-performance/admin/evidence.csv`,
  );
  for (const [key, value] of Object.entries(query)) {
    if (value) url.searchParams.set(key, String(value));
  }
  const res = await fetch(url.toString(), { credentials: "include" });
  if (!res.ok) throw new Error(`Export failed (${res.status})`);
  const blob = await res.blob();
  const objectUrl = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = objectUrl;
  a.download = `coa-evidence-${query.month ?? "export"}.csv`;
  a.click();
  URL.revokeObjectURL(objectUrl);
}

/** Required client fields by metric key (mirrors backend). */
export const CLIENT_FIELD_REQUIREMENTS: Record<
  string,
  Array<keyof ClientRowInput>
> = {
  bk_accounts: ["phone", "nidNumber"],
  ezinsure_agents_applied: ["phone", "email"],
  internet_subscriptions: ["phone", "simNumber"],
  internet_agents_applied: ["phone", "nidNumber"],
};

/** Extra optional fields shown in the log form beyond required. */
export const CLIENT_OPTIONAL_FIELDS: Record<
  string,
  Array<keyof ClientRowInput>
> = {
  bk_accounts: ["email", "accountRef"],
};

export function updateCoaEvidenceClient(
  clientId: string,
  input: {
    accountRef?: string;
    email?: string;
    phone?: string;
    nidNumber?: string;
    province?: string;
    district?: string;
    sector?: string;
    cell?: string;
  },
) {
  return runMutation(() =>
    apiRequest<{
      id: string;
      completionStatus: CoaEvidenceCompletionStatus;
      accountRef?: string;
    }>(`/coa-performance/clients/${clientId}`, {
      method: "PATCH",
      body: input,
    }),
  );
}

/** Attach client + stock serial to a legacy file-only smartphone entry. */
export function enrichLegacyCoaEvidence(
  entryId: string,
  input: { fullName: string; phone: string; stockUnitId: string },
) {
  return runMutation(() =>
    apiRequest<CoaPerformanceEntry>(
      `/coa-performance/entries/${encodeURIComponent(entryId)}/enrich-legacy`,
      { method: "POST", body: input },
    ),
  );
}

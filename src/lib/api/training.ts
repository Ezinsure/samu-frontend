import { API_BASE_URL, apiRequest } from "@/lib/http/client";
import { apiRequestList } from "@/lib/http/list";
import { runMutation, type MutationResult } from "@/lib/http/mutation";
import type { Paginated } from "@/types";

export interface TrainingSession {
  id: string;
  title: string | null;
  sessionDate: string;
  /** Only present for people who can manage the session. */
  attendanceToken: string | null;
  attendanceOpen: boolean;
  createdByName?: string;
  createdAt: string;
  /** True for Admin and the TC who created the session. */
  canManage: boolean;
}

export interface TrainingSessionSummary extends TrainingSession {
  /** All check-in rows, including emails that matched no agent. */
  attendanceCount: number;
  attendedAgents: number;
  expectedAgents: number;
  /** % of expected agents who attended; null when nobody is expected. */
  attendanceRate: number | null;
}

export interface TrainingAttendee {
  attendanceId: string;
  agentId: string;
  code: string;
  name: string;
  email: string;
  status: string;
  tcName?: string;
  checkedInAt?: string;
  followUpNote?: string;
}

export interface TrainingNoShow {
  agentId: string;
  code: string;
  name: string;
  email?: string;
  phone: string;
  status: string;
  tcName?: string;
}

export interface TrainingSessionDetail {
  session: TrainingSession;
  attended: TrainingAttendee[];
  missing: TrainingNoShow[];
  unmatchedEmails: string[];
  stats: {
    attendedAgents: number;
    expectedAgents: number;
    attendanceRate: number | null;
  };
}

/** Public check-in URL agents open (they must be signed in). */
export function trainingAttendanceUrl(token: string): string {
  const path = `/training/attend/${token}`;
  if (typeof window === "undefined") return path;
  return `${window.location.origin}${path}`;
}

export function listTrainingSessions(query?: {
  page?: number;
  pageSize?: number;
}): Promise<Paginated<TrainingSessionSummary>> {
  return apiRequestList<TrainingSessionSummary>("/training/sessions", {
    query,
  });
}

export function getTrainingSession(id: string): Promise<TrainingSessionDetail> {
  return apiRequest<TrainingSessionDetail>(
    `/training/sessions/${encodeURIComponent(id)}`,
  );
}

export function createTrainingSession(input: {
  title: string;
  sessionDate: string;
  emailAgents?: boolean;
}): Promise<MutationResult<TrainingSession>> {
  return runMutation(() =>
    apiRequest<TrainingSession>("/training/sessions", {
      method: "POST",
      body: input,
    }),
  );
}

export type AttendanceStatus = "attended" | "missed" | "open" | "upcoming";

export interface AttendanceHistoryItem {
  sessionId: string;
  title: string | null;
  sessionDate: string;
  status: AttendanceStatus;
  checkedInAt?: string;
  followUpNote?: string;
}

/** One agent's attendance: headline numbers plus every relevant session. */
export interface AttendanceSummary {
  summary: {
    attended: number;
    missed: number;
    /** Sessions that count towards the rate (attended + missed). */
    total: number;
    /** 0-100, null until at least one session has closed. */
    ratePercent: number | null;
  };
  sessions: AttendanceHistoryItem[];
}

/** The signed-in agent's own attendance (agent portal). */
export function getMyAttendanceSummary(): Promise<AttendanceSummary> {
  return apiRequest<AttendanceSummary>("/training/me/attendance-summary");
}

export function updateTrainingSession(
  id: string,
  input: { title?: string; sessionDate?: string },
): Promise<MutationResult<TrainingSession>> {
  return runMutation(() =>
    apiRequest<TrainingSession>(`/training/sessions/${encodeURIComponent(id)}`, {
      method: "PATCH",
      body: input,
    }),
  );
}

export function deleteTrainingSession(
  id: string,
): Promise<MutationResult<{ id: string }>> {
  return runMutation(() =>
    apiRequest<{ id: string }>(`/training/sessions/${encodeURIComponent(id)}`, {
      method: "DELETE",
    }),
  );
}

export function setTrainingAttendanceOpen(
  id: string,
  open: boolean,
): Promise<MutationResult<TrainingSession>> {
  return runMutation(() =>
    apiRequest<TrainingSession>(
      `/training/sessions/${encodeURIComponent(id)}/open`,
      { method: "PATCH", body: { open } },
    ),
  );
}

export function rotateTrainingLink(
  id: string,
): Promise<MutationResult<TrainingSession>> {
  return runMutation(() =>
    apiRequest<TrainingSession>(
      `/training/sessions/${encodeURIComponent(id)}/rotate-token`,
      { method: "POST" },
    ),
  );
}

export function setAttendanceFollowUp(
  attendanceId: string,
  note: string,
): Promise<MutationResult<{ id: string; followUpNote?: string }>> {
  return runMutation(() =>
    apiRequest(`/training/attendance/${encodeURIComponent(attendanceId)}/follow-up`, {
      method: "PATCH",
      body: { note },
    }),
  );
}

export async function downloadTrainingSessionCsv(id: string): Promise<void> {
  const url = `${API_BASE_URL}/api/v1/training/sessions/${encodeURIComponent(id)}/attendance.csv`;
  const res = await fetch(url, { credentials: "include" });
  if (!res.ok) throw new Error(`Export failed (${res.status})`);
  const blob = await res.blob();
  const objectUrl = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = objectUrl;
  a.download = `training-${id}-attendance.csv`;
  a.click();
  URL.revokeObjectURL(objectUrl);
}

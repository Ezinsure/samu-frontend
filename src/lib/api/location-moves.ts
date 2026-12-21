import { API_BASE_URL, apiRequest } from "@/lib/http/client";
import { runMutation, type MutationResult } from "@/lib/http/mutation";

export type LocationChangeStatus =
  | "pending"
  | "pending_tc"
  | "pending_admin"
  | "approved"
  | "rejected"
  | "cancelled";

export interface LocationGeo {
  province: string;
  district: string;
  sector: string;
  cell: string;
  village?: string;
  lat?: number;
  lng?: number;
  tcUserId?: string;
}

export interface LocationMoveRequest {
  id: string;
  agentId: string;
  agentCode?: string;
  agentName?: string;
  requestedByUserId: string;
  requestedByName?: string;
  status: LocationChangeStatus;
  reason?: string;
  from: LocationGeo;
  to: LocationGeo;
  decidedByUserId?: string;
  decidedByName?: string;
  decidedAt?: string;
  decisionNote?: string;
  createdAt: string;
  updatedAt: string;
}

export interface MyLocationPayload {
  agentId: string;
  code: string;
  name: string;
  current: LocationGeo;
  pendingRequest: LocationMoveRequest | null;
}

export interface MovementReport {
  total: number;
  movements: LocationMoveRequest[];
}

export function getMyLocation(): Promise<MyLocationPayload> {
  return apiRequest<MyLocationPayload>("/location-moves/me");
}

export function listLocationMoves(query?: {
  status?: LocationChangeStatus;
  agentId?: string;
  district?: string;
  from?: string;
  to?: string;
}): Promise<LocationMoveRequest[]> {
  return apiRequest<LocationMoveRequest[]>("/location-moves", { query });
}

export function getLocationMove(id: string): Promise<LocationMoveRequest> {
  return apiRequest<LocationMoveRequest>(
    `/location-moves/${encodeURIComponent(id)}`,
  );
}

export function createLocationMove(input: {
  agentId?: string;
  reason?: string;
  to: {
    province: string;
    district: string;
    sector: string;
    cell: string;
    village?: string;
    lat?: number;
    lng?: number;
  };
}): Promise<MutationResult<LocationMoveRequest>> {
  return runMutation(() =>
    apiRequest<LocationMoveRequest>("/location-moves", {
      method: "POST",
      body: input,
    }),
  );
}

export function decideLocationMove(
  id: string,
  input: { decision: "approved" | "rejected"; note?: string },
): Promise<MutationResult<LocationMoveRequest>> {
  return runMutation(() =>
    apiRequest<LocationMoveRequest>(
      `/location-moves/${encodeURIComponent(id)}/decide`,
      { method: "POST", body: input },
    ),
  );
}

export function cancelLocationMove(
  id: string,
): Promise<MutationResult<LocationMoveRequest>> {
  return runMutation(() =>
    apiRequest<LocationMoveRequest>(
      `/location-moves/${encodeURIComponent(id)}/cancel`,
      { method: "POST" },
    ),
  );
}

export function getMovementReport(query?: {
  status?: LocationChangeStatus;
  district?: string;
  from?: string;
  to?: string;
}): Promise<MovementReport> {
  return apiRequest<MovementReport>("/location-moves/report", { query });
}

export async function downloadMovementReportCsv(query?: {
  status?: LocationChangeStatus;
  district?: string;
  from?: string;
  to?: string;
}): Promise<void> {
  const url = new URL(`${API_BASE_URL}/api/v1/location-moves/report.csv`);
  if (query) {
    for (const [key, value] of Object.entries(query)) {
      if (value) url.searchParams.set(key, String(value));
    }
  }
  const res = await fetch(url.toString(), { credentials: "include" });
  if (!res.ok) throw new Error(`Export failed (${res.status})`);
  const blob = await res.blob();
  const objectUrl = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = objectUrl;
  a.download = `location-moves-${new Date().toISOString().slice(0, 10)}.csv`;
  a.click();
  URL.revokeObjectURL(objectUrl);
}

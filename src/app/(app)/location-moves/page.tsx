"use client";

import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import { ErrorState } from "@/components/shared/error-state";
import { PageHeader } from "@/components/shared/page-header";
import { PermissionDenied } from "@/components/shared/permission-denied";
import { StatusBadge, type StatusTone } from "@/components/shared/status-badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import {
  decideLocationMove,
  listLocationMoves,
  type LocationChangeStatus,
  type LocationMoveRequest,
} from "@/lib/api/location-moves";
import { useAuth } from "@/lib/auth/auth-context";

function statusTone(status: LocationChangeStatus): StatusTone {
  if (status === "approved") return "success";
  if (status === "rejected" || status === "cancelled") return "danger";
  if (status === "pending_admin") return "warning";
  return "warning";
}

function statusLabel(status: LocationChangeStatus): string {
  if (status === "pending_tc" || status === "pending") return "Awaiting TC";
  if (status === "pending_admin") return "Awaiting Admin";
  return status;
}

function formatGeo(geo: LocationMoveRequest["from"]) {
  return [geo.province, geo.district, geo.sector, geo.cell]
    .filter(Boolean)
    .join(" · ");
}

export default function LocationMovesApprovalPage() {
  const { user } = useAuth();
  const canDecide =
    user?.role === "ADMIN" ||
    user?.role === "OPERATIONS_MANAGER" ||
    user?.role === "TERRITORY_COORDINATOR";
  const isAdmin =
    user?.role === "ADMIN" || user?.role === "OPERATIONS_MANAGER";

  const [tab, setTab] = useState<"pending" | "history">("pending");
  const [rows, setRows] = useState<LocationMoveRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [busyId, setBusyId] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      if (tab === "pending") {
        setRows(await listLocationMoves({ status: "pending" }));
      } else {
        const [approved, rejected, cancelled] = await Promise.all([
          listLocationMoves({ status: "approved" }),
          listLocationMoves({ status: "rejected" }),
          listLocationMoves({ status: "cancelled" }),
        ]);
        setRows(
          [...approved, ...rejected, ...cancelled].sort((a, b) =>
            (b.decidedAt ?? b.updatedAt).localeCompare(
              a.decidedAt ?? a.updatedAt,
            ),
          ),
        );
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load requests");
    } finally {
      setLoading(false);
    }
  }, [tab]);

  useEffect(() => {
    if (canDecide) void load();
  }, [canDecide, load]);

  if (user && !canDecide) return <PermissionDenied />;

  async function decide(
    id: string,
    decision: "approved" | "rejected",
  ) {
    setBusyId(id);
    const result = await decideLocationMove(id, {
      decision,
      note: notes[id]?.trim() || undefined,
    });
    setBusyId(null);
    if (!result.ok) {
      toast.error("Decision failed", { description: result.error });
      return;
    }
    const next = result.data.status;
    toast.success(
      next === "pending_admin"
        ? "TC approved — sent to Admin"
        : decision === "approved"
          ? "Move approved"
          : "Move rejected",
    );
    void load();
  }

  function canActOn(row: LocationMoveRequest) {
    if (tab !== "pending") return false;
    if (isAdmin) return true;
    return row.status === "pending_tc" || row.status === "pending";
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Location move approvals"
        description="TC reviews first when a destination coordinator exists; Admin always makes the final decision (and may short-circuit)."
      />

      <Tabs
        value={tab}
        onValueChange={(v) => setTab(v === "history" ? "history" : "pending")}
      >
        <TabsList>
          <TabsTrigger value="pending">Pending</TabsTrigger>
          <TabsTrigger value="history">History</TabsTrigger>
        </TabsList>

        <TabsContent value={tab} className="mt-4 space-y-3">
          {loading ? (
            <Skeleton className="h-40 w-full" />
          ) : error ? (
            <ErrorState
              title="Could not load requests"
              description={error}
              onRetry={() => void load()}
            />
          ) : rows.length === 0 ? (
            <Card>
              <CardContent className="py-8 text-sm text-foreground-secondary">
                {tab === "pending"
                  ? "No pending location move requests."
                  : "No decided location moves in your scope yet."}
              </CardContent>
            </Card>
          ) : (
            rows.map((row) => (
              <Card key={row.id}>
                <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2 space-y-0 pb-2">
                  <div>
                    <CardTitle className="text-base">
                      {row.agentName ?? "Agent"}
                      {row.agentCode ? ` (${row.agentCode})` : ""}
                    </CardTitle>
                    <p className="text-xs text-foreground-muted">
                      Requested {new Date(row.createdAt).toLocaleString()}
                      {row.requestedByName
                        ? ` by ${row.requestedByName}`
                        : ""}
                      {row.decidedAt
                        ? ` · decided ${new Date(row.decidedAt).toLocaleString()}`
                        : ""}
                    </p>
                  </div>
                  <StatusBadge
                    label={statusLabel(row.status)}
                    tone={statusTone(row.status)}
                    showIcon={false}
                  />
                </CardHeader>
                <CardContent className="space-y-3 text-sm">
                  <p>
                    <span className="text-foreground-muted">From:</span>{" "}
                    {formatGeo(row.from)}
                  </p>
                  <p>
                    <span className="text-foreground-muted">To:</span>{" "}
                    {formatGeo(row.to)}
                  </p>
                  {row.reason ? (
                    <p className="text-foreground-secondary">
                      Reason: {row.reason}
                    </p>
                  ) : null}
                  {row.decisionNote ? (
                    <p className="text-foreground-secondary">
                      Note: {row.decisionNote}
                    </p>
                  ) : null}
                  {canActOn(row) ? (
                    <>
                      <Textarea
                        placeholder="Decision note (optional)"
                        value={notes[row.id] ?? ""}
                        onChange={(e) =>
                          setNotes((prev) => ({
                            ...prev,
                            [row.id]: e.target.value,
                          }))
                        }
                        rows={2}
                      />
                      <div className="flex flex-wrap gap-2">
                        <Button
                          type="button"
                          size="sm"
                          disabled={busyId === row.id}
                          onClick={() => void decide(row.id, "approved")}
                        >
                          {isAdmin &&
                          (row.status === "pending_tc" ||
                            row.status === "pending")
                            ? "Approve (final)"
                            : isAdmin
                              ? "Approve"
                              : "Approve → Admin"}
                        </Button>
                        <Button
                          type="button"
                          size="sm"
                          variant="secondary"
                          disabled={busyId === row.id}
                          onClick={() => void decide(row.id, "rejected")}
                        >
                          Reject
                        </Button>
                      </div>
                    </>
                  ) : null}
                </CardContent>
              </Card>
            ))
          )}
        </TabsContent>
      </Tabs>
    </div>
  );
}

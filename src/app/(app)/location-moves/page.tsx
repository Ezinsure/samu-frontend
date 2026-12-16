"use client";

import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import { ErrorState } from "@/components/shared/error-state";
import { PageHeader } from "@/components/shared/page-header";
import { PermissionDenied } from "@/components/shared/permission-denied";
import { StatusBadge } from "@/components/shared/status-badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import {
  decideLocationMove,
  listLocationMoves,
  type LocationMoveRequest,
} from "@/lib/api/location-moves";
import { useAuth } from "@/lib/auth/auth-context";

export default function LocationMovesApprovalPage() {
  const { user } = useAuth();
  const canDecide =
    user?.role === "ADMIN" ||
    user?.role === "OPERATIONS_MANAGER" ||
    user?.role === "TERRITORY_COORDINATOR";

  const [rows, setRows] = useState<LocationMoveRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [busyId, setBusyId] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setRows(await listLocationMoves({ status: "pending" }));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load requests");
    } finally {
      setLoading(false);
    }
  }, []);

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
    toast.success(decision === "approved" ? "Move approved" : "Move rejected");
    void load();
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Location move approvals"
        description="Approve or reject agent work-location moves for your destination district (or any district as Admin)."
      />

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
            No pending location move requests.
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-3">
          {rows.map((row) => (
            <Card key={row.id}>
              <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2 space-y-0 pb-2">
                <div>
                  <CardTitle className="text-base">
                    {row.agentName ?? "Agent"}
                    {row.agentCode ? ` (${row.agentCode})` : ""}
                  </CardTitle>
                  <p className="text-xs text-foreground-muted">
                    Requested{" "}
                    {new Date(row.createdAt).toLocaleString()}
                    {row.requestedByName
                      ? ` by ${row.requestedByName}`
                      : ""}
                  </p>
                </div>
                <StatusBadge label={row.status} tone="warning" showIcon={false} />
              </CardHeader>
              <CardContent className="space-y-3 text-sm">
                <p>
                  <span className="text-foreground-muted">From:</span>{" "}
                  {[row.from.province, row.from.district, row.from.sector, row.from.cell]
                    .filter(Boolean)
                    .join(" · ")}
                </p>
                <p>
                  <span className="text-foreground-muted">To:</span>{" "}
                  {[row.to.province, row.to.district, row.to.sector, row.to.cell]
                    .filter(Boolean)
                    .join(" · ")}
                </p>
                {row.reason ? (
                  <p className="text-foreground-secondary">Reason: {row.reason}</p>
                ) : null}
                <Textarea
                  placeholder="Decision note (optional)"
                  value={notes[row.id] ?? ""}
                  onChange={(e) =>
                    setNotes((prev) => ({ ...prev, [row.id]: e.target.value }))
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
                    Approve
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
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}

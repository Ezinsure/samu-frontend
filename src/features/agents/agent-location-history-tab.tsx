"use client";

import { useEffect, useState } from "react";
import { StatusBadge } from "@/components/shared/status-badge";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import {
  listLocationMoves,
  type LocationMoveRequest,
} from "@/lib/api/location-moves";

export function AgentLocationHistoryTab({ agentId }: { agentId: string }) {
  const [rows, setRows] = useState<LocationMoveRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    void listLocationMoves({ agentId })
      .then((data) => {
        if (!cancelled) setRows(data);
      })
      .catch((err) => {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : "Could not load moves");
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [agentId]);

  if (loading) return <Skeleton className="h-32 w-full" />;
  if (error) {
    return (
      <Card>
        <CardContent className="py-6 text-sm text-foreground-secondary">
          {error}
        </CardContent>
      </Card>
    );
  }
  if (rows.length === 0) {
    return (
      <Card>
        <CardContent className="py-6 text-sm text-foreground-secondary">
          No location move requests for this agent.
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-3">
      {rows.map((row) => (
        <Card key={row.id}>
          <CardContent className="space-y-2 py-4 text-sm">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="font-medium">
                {row.from.district} → {row.to.district}
              </p>
              <StatusBadge
                label={row.status.replace(/_/g, " ")}
                tone={
                  row.status === "approved"
                    ? "success"
                    : row.status === "rejected" || row.status === "cancelled"
                      ? "danger"
                      : "warning"
                }
                showIcon={false}
              />
            </div>
            <p className="text-xs text-foreground-muted">
              {new Date(row.createdAt).toLocaleString()}
              {row.decidedAt
                ? ` · decided ${new Date(row.decidedAt).toLocaleString()}`
                : ""}
            </p>
            {row.decisionNote ? (
              <p className="text-foreground-secondary">{row.decisionNote}</p>
            ) : null}
          </CardContent>
        </Card>
      ))}
    </div>
  );
}

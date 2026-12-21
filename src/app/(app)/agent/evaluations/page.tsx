"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { EmptyState } from "@/components/shared/empty-state";
import { ErrorState } from "@/components/shared/error-state";
import { PageHeader } from "@/components/shared/page-header";
import { PermissionDenied } from "@/components/shared/permission-denied";
import { StatusBadge } from "@/components/shared/status-badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import {
  listMyEvaluations,
  type AgentEvaluationListItem,
} from "@/lib/api/evaluations";
import { useAuth } from "@/lib/auth/auth-context";

export default function AgentEvaluationsPage() {
  const { user } = useAuth();
  const [rows, setRows] = useState<AgentEvaluationListItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setRows(await listMyEvaluations());
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load evaluations");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (user?.role === "AGENT") void load();
  }, [user?.role, load]);

  if (user && user.role !== "AGENT") return <PermissionDenied />;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Evaluations"
        description="Complete open evaluations and review your past scores."
      />

      {loading ? (
        <Skeleton className="h-32 w-full" />
      ) : error ? (
        <ErrorState
          title="Could not load evaluations"
          description={error}
          onRetry={() => void load()}
        />
      ) : rows.length === 0 ? (
        <EmptyState
          title="No evaluations yet"
          description="When Irembo publishes an evaluation, it will appear here for you to complete."
        />
      ) : (
        <div className="space-y-3">
          {rows.map((row) => (
            <Card key={row.id}>
              <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2 space-y-0">
                <div>
                  <CardTitle className="text-base">{row.title}</CardTitle>
                  {row.mySubmission ? (
                    <p className="text-sm text-foreground-secondary">
                      Your score: {row.mySubmission.scoreCorrect}/
                      {row.mySubmission.scoreTotal} ({row.mySubmission.percent}
                      %)
                    </p>
                  ) : row.description ? (
                    <p className="text-sm text-foreground-secondary">
                      {row.description}
                    </p>
                  ) : null}
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <StatusBadge
                    label={row.status}
                    tone={row.status === "open" ? "success" : "neutral"}
                    showIcon={false}
                  />
                  {row.canSubmit ? (
                    <Button asChild size="sm">
                      <Link href={`/agent/evaluations/${row.id}`}>
                        Take evaluation
                      </Link>
                    </Button>
                  ) : row.mySubmission ? (
                    <Button asChild size="sm" variant="secondary">
                      <Link href={`/agent/evaluations/${row.id}`}>
                        View result
                      </Link>
                    </Button>
                  ) : null}
                </div>
              </CardHeader>
              {row.externalLink && !row.mySubmission ? (
                <CardContent className="pt-0 text-xs text-foreground-muted">
                  Optional external form:{" "}
                  <a
                    href={row.externalLink}
                    target="_blank"
                    rel="noreferrer"
                    className="underline"
                  >
                    open link
                  </a>
                </CardContent>
              ) : null}
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}

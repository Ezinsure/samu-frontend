"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { ChevronRight } from "lucide-react";
import { ErrorState } from "@/components/shared/error-state";
import { PageHeader } from "@/components/shared/page-header";
import { PermissionDenied } from "@/components/shared/permission-denied";
import { StatusBadge } from "@/components/shared/status-badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { EvaluationEditorDialog } from "@/features/evaluations/evaluation-editor-dialog";
import {
  getEvaluationOverview,
  listEvaluations,
  type EvaluationCampaign,
  type EvaluationOverview,
} from "@/lib/api/evaluations";
import { useAuth } from "@/lib/auth/auth-context";
import { cn } from "@/lib/utils";

export default function IremboEvaluationsPage() {
  const { user } = useAuth();
  const canManage =
    user?.role === "IREMBO_PARTNER" ||
    user?.role === "ADMIN" ||
    user?.role === "OPERATIONS_MANAGER";

  const [rows, setRows] = useState<EvaluationCampaign[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [overview, setOverview] = useState<EvaluationOverview | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [createOpen, setCreateOpen] = useState(false);
  const pageSize = 20;

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [list, ov] = await Promise.all([
        listEvaluations({ page, pageSize }),
        getEvaluationOverview(),
      ]);
      setRows(list.data);
      setTotal(list.total);
      setOverview(ov);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not load evaluations",
      );
    } finally {
      setLoading(false);
    }
  }, [page]);

  useEffect(() => {
    if (canManage) void load();
  }, [canManage, load]);

  if (user && !canManage) return <PermissionDenied />;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Evaluations"
        description="Create native agent evaluations, publish them, and review scores and free-text feedback."
        actions={
          <Button type="button" size="sm" onClick={() => setCreateOpen(true)}>
            New evaluation
          </Button>
        }
      />

      {overview ? (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          <Stat label="Open" value={String(overview.openCampaigns)} />
          <Stat label="Closed" value={String(overview.closedCampaigns)} />
          <Stat label="Submissions" value={String(overview.totalSubmissions)} />
          <Stat
            label="Certified agents"
            value={String(overview.expectedCertifiedAgents ?? "—")}
          />
          <Stat
            label="Avg score"
            value={
              overview.averagePercent != null
                ? `${overview.averagePercent}%`
                : "—"
            }
          />
        </div>
      ) : null}

      {loading ? (
        <Skeleton className="h-40 w-full" />
      ) : error ? (
        <ErrorState
          title="Could not load evaluations"
          description={error}
          onRetry={() => void load()}
        />
      ) : rows.length === 0 ? (
        <Card>
          <CardContent className="py-8 text-sm text-foreground-secondary">
            No evaluations yet. Create a draft with multiple-choice questions
            (and optional free-text), then publish so agents can complete it in
            SAMU.
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-3">
          {rows.map((row) => (
            <Link
              key={row.id}
              href={`/irembo/evaluations/${row.id}`}
              className={cn(
                "group block rounded-[var(--radius-lg)] border border-border bg-surface",
                "shadow-[var(--samu-shadow-card)] transition",
                "hover:border-primary-600/50 hover:bg-muted/30 focus-visible:outline-none",
                "focus-visible:ring-2 focus-visible:ring-primary-600",
              )}
            >
              <div className="flex items-start justify-between gap-3 px-5 py-4">
                <div className="min-w-0 flex-1 space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="text-base font-semibold text-foreground group-hover:text-primary-700 dark:group-hover:text-primary-300">
                      {row.title}
                    </p>
                    <StatusBadge
                      label={row.status}
                      tone={
                        row.status === "open"
                          ? "success"
                          : row.status === "closed"
                            ? "neutral"
                            : "warning"
                      }
                      showIcon={false}
                    />
                  </div>
                  <p className="text-xs text-foreground-muted">
                    {row.submissionCount ?? 0} submission
                    {(row.submissionCount ?? 0) === 1 ? "" : "s"}
                    {row.averagePercent != null
                      ? ` · avg ${row.averagePercent}%`
                      : ""}
                    {row.completionRate != null
                      ? ` · ${row.completionRate}% of certified agents`
                      : ""}
                    {row.publishedAt
                      ? ` · published ${new Date(row.publishedAt).toLocaleDateString()}`
                      : " · draft"}
                  </p>
                  {row.description ? (
                    <p className="line-clamp-2 text-sm text-foreground-secondary">
                      {row.description}
                    </p>
                  ) : null}
                  <p className="pt-1 text-xs font-medium text-primary-700 opacity-0 transition group-hover:opacity-100 dark:text-primary-300">
                    Open evaluation
                  </p>
                </div>
                <ChevronRight
                  className="mt-1 h-5 w-5 shrink-0 text-foreground-muted transition group-hover:translate-x-0.5 group-hover:text-primary-700 dark:group-hover:text-primary-300"
                  aria-hidden
                />
              </div>
            </Link>
          ))}
          {total > pageSize ? (
            <div className="flex items-center justify-between gap-3 pt-2">
              <p className="text-xs text-foreground-muted">
                Page {page} of {Math.ceil(total / pageSize)} · {total} total
              </p>
              <div className="flex gap-2">
                <Button
                  type="button"
                  size="sm"
                  variant="secondary"
                  disabled={page <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                >
                  Previous
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="secondary"
                  disabled={page * pageSize >= total}
                  onClick={() => setPage((p) => p + 1)}
                >
                  Next
                </Button>
              </div>
            </div>
          ) : null}
        </div>
      )}

      <EvaluationEditorDialog
        open={createOpen}
        onOpenChange={setCreateOpen}
        campaign={null}
        onSaved={() => void load()}
      />
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <Card className="border-border/80 shadow-[var(--samu-shadow-card)]">
      <CardContent className="flex min-h-[112px] flex-col justify-between gap-4 px-5 py-5">
        <p className="px-0.5 text-[11px] font-semibold uppercase tracking-[0.08em] text-foreground-muted">
          {label}
        </p>
        <p className="px-0.5 text-3xl font-semibold tabular-nums tracking-tight text-foreground">
          {value}
        </p>
      </CardContent>
    </Card>
  );
}

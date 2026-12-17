"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import { ErrorState } from "@/components/shared/error-state";
import { PageHeader } from "@/components/shared/page-header";
import { PermissionDenied } from "@/components/shared/permission-denied";
import { StatusBadge } from "@/components/shared/status-badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { EvaluationEditorDialog } from "@/features/evaluations/evaluation-editor-dialog";
import {
  closeEvaluation,
  downloadEvaluationResultsCsv,
  duplicateEvaluation,
  getEvaluationResults,
  publishEvaluation,
  reopenEvaluation,
  type EvaluationResults,
} from "@/lib/api/evaluations";
import { useAuth } from "@/lib/auth/auth-context";

export default function IremboEvaluationDetailPage() {
  const { user } = useAuth();
  const params = useParams();
  const id = String(params.id ?? "");
  const canManage =
    user?.role === "IREMBO_PARTNER" ||
    user?.role === "ADMIN" ||
    user?.role === "OPERATIONS_MANAGER";

  const [data, setData] = useState<EvaluationResults | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [page, setPage] = useState(1);
  const pageSize = 50;
  const router = useRouter();

  const load = useCallback(async () => {
    if (!id) return;
    setLoading(true);
    setError(null);
    try {
      setData(await getEvaluationResults(id, { page, pageSize }));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load results");
      setData(null);
    } finally {
      setLoading(false);
    }
  }, [id, page]);

  useEffect(() => {
    if (canManage) void load();
  }, [canManage, load]);

  if (user && !canManage) return <PermissionDenied />;

  const campaign = data?.campaign;

  async function onPublish() {
    setBusy(true);
    const result = await publishEvaluation(id);
    setBusy(false);
    if (!result.ok) {
      toast.error("Publish failed", { description: result.error });
      return;
    }
    toast.success("Evaluation published — admins emailed");
    void load();
  }

  async function onClose() {
    setBusy(true);
    const result = await closeEvaluation(id);
    setBusy(false);
    if (!result.ok) {
      toast.error("Close failed", { description: result.error });
      return;
    }
    toast.success("Evaluation deactivated");
    void load();
  }

  async function onReopen() {
    setBusy(true);
    const result = await reopenEvaluation(id);
    setBusy(false);
    if (!result.ok) {
      toast.error("Could not activate evaluation", {
        description: result.error,
      });
      return;
    }
    toast.success("Evaluation activated — agents can take it again");
    void load();
  }

  async function onDuplicate() {
    setBusy(true);
    const result = await duplicateEvaluation(id);
    setBusy(false);
    if (!result.ok) {
      toast.error("Could not duplicate", { description: result.error });
      return;
    }
    toast.success("Copied to a new draft");
    router.push(`/irembo/evaluations/${result.data.id}`);
  }

  async function onExport() {
    try {
      await downloadEvaluationResultsCsv(id);
    } catch (err) {
      toast.error("Export failed", {
        description: err instanceof Error ? err.message : undefined,
      });
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title={campaign?.title ?? "Evaluation"}
        description={
          campaign?.description ??
          "Participant scores, free-text answers, and campaign controls."
        }
        actions={
          <div className="flex flex-wrap gap-2">
            <Button asChild size="sm" variant="secondary">
              <Link href="/irembo/evaluations">Back</Link>
            </Button>
            {campaign?.status === "draft" ? (
              <Button
                type="button"
                size="sm"
                variant="secondary"
                disabled={busy}
                onClick={() => setEditOpen(true)}
              >
                Edit questions
              </Button>
            ) : null}
            {campaign ? (
              <Button
                type="button"
                size="sm"
                variant="secondary"
                disabled={busy}
                onClick={() => void onDuplicate()}
              >
                Duplicate
              </Button>
            ) : null}
            {data && data.participants.length > 0 ? (
              <Button
                type="button"
                size="sm"
                variant="secondary"
                onClick={() => void onExport()}
              >
                Export CSV
              </Button>
            ) : null}
            {campaign?.status === "draft" ? (
              <Button
                type="button"
                size="sm"
                disabled={busy}
                onClick={() => void onPublish()}
              >
                Publish
              </Button>
            ) : null}
            {campaign?.status === "open" ? (
              <Button
                type="button"
                size="sm"
                variant="secondary"
                disabled={busy}
                onClick={() => void onClose()}
              >
                Deactivate
              </Button>
            ) : null}
            {campaign?.status === "closed" ? (
              <Button
                type="button"
                size="sm"
                disabled={busy}
                onClick={() => void onReopen()}
              >
                Activate
              </Button>
            ) : null}
            <Button asChild size="sm" variant="secondary">
              <Link href="/broadcasts">Send broadcast</Link>
            </Button>
          </div>
        }
      />

      {loading ? (
        <Skeleton className="h-48 w-full" />
      ) : error ? (
        <ErrorState
          title="Could not load evaluation"
          description={error}
          onRetry={() => void load()}
        />
      ) : !data || !campaign ? (
        <ErrorState title="Not found" description="Evaluation missing." />
      ) : (
        <>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <Card>
              <CardContent className="flex min-h-[96px] flex-col justify-between gap-2 px-4 py-4">
                <p className="text-xs font-medium uppercase tracking-wide text-foreground-muted">
                  Status
                </p>
                <StatusBadge
                  label={campaign.status}
                  tone={
                    campaign.status === "open"
                      ? "success"
                      : campaign.status === "closed"
                        ? "neutral"
                        : "warning"
                  }
                  showIcon={false}
                />
              </CardContent>
            </Card>
            <Card>
              <CardContent className="flex min-h-[96px] flex-col justify-between gap-2 px-4 py-4">
                <p className="text-xs font-medium uppercase tracking-wide text-foreground-muted">
                  Submitted
                </p>
                <p className="text-3xl font-semibold tabular-nums">
                  {data.meta.total}
                  {data.expectedAgents != null ? (
                    <span className="text-base font-normal text-foreground-muted">
                      {" "}
                      / {data.expectedAgents}
                    </span>
                  ) : null}
                </p>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="flex min-h-[96px] flex-col justify-between gap-2 px-4 py-4">
                <p className="text-xs font-medium uppercase tracking-wide text-foreground-muted">
                  Avg score
                </p>
                <p className="text-3xl font-semibold tabular-nums">
                  {campaign.averagePercent != null
                    ? `${campaign.averagePercent}%`
                    : "—"}
                </p>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="flex min-h-[96px] flex-col justify-between gap-2 px-4 py-4">
                <p className="text-xs font-medium uppercase tracking-wide text-foreground-muted">
                  Completion
                </p>
                <p className="text-3xl font-semibold tabular-nums">
                  {data.completionRate != null
                    ? `${data.completionRate}%`
                    : "—"}
                </p>
              </CardContent>
            </Card>
          </div>

          {data.gradeDistribution && data.meta.total > 0 ? (
            <div className="flex flex-wrap gap-2 text-sm">
              {(["A", "B", "C", "D", "F"] as const).map((letter) => (
                <span
                  key={letter}
                  className="rounded-md border border-border bg-muted/30 px-2.5 py-1 tabular-nums"
                >
                  {letter}: {data.gradeDistribution?.[letter] ?? 0}
                </span>
              ))}
            </div>
          ) : null}

          {campaign.externalLink ? (
            <a
              href={campaign.externalLink}
              target="_blank"
              rel="noreferrer"
              className="text-sm text-primary underline"
            >
              External form link
            </a>
          ) : null}

          {campaign.status === "draft" ? (
            <Card>
              <CardContent className="py-4 text-sm text-foreground-secondary">
                Draft — publish to open submissions for agents and email all
                active Admins. Share WhatsApp updates manually or via Broadcasts
                (optional external Google link is stored on this campaign).
              </CardContent>
            </Card>
          ) : null}

          <Card>
            <CardHeader>
              <CardTitle className="text-base">Questions</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3 text-sm">
              {data.questions.map((q, i) => {
                const key = new Set(
                  q.correctOptions?.length
                    ? q.correctOptions
                    : q.correctOption
                      ? [q.correctOption]
                      : [],
                );
                return (
                  <div
                    key={q.id}
                    className="space-y-1.5 border-b border-border pb-3 last:border-0"
                  >
                    <p className="font-medium">
                      {i + 1}. {q.label}
                    </p>
                    <p className="text-xs text-foreground-muted">
                      {q.tabTitle} · {q.type.replace("_", " ")}
                      {q.graded
                        ? ` · ${q.points} pt${q.points === 1 ? "" : "s"}`
                        : " · not graded"}
                      {q.correctRate != null
                        ? ` · ${q.correctRate}% correct (${q.correctCount}/${data.meta.total})`
                        : ""}
                    </p>
                    {q.type === "yes_no" && q.correctOption ? (
                      <p className="text-xs text-success">
                        Correct:{" "}
                        {q.correctOption.toLowerCase() === "yes" ? "Yes" : "No"}
                      </p>
                    ) : null}
                    {q.options?.length ? (
                      <ul className="space-y-1">
                        {q.options.map((o) => (
                          <li
                            key={o}
                            className={
                              key.has(o)
                                ? "whitespace-pre-wrap break-words text-success"
                                : "whitespace-pre-wrap break-words text-foreground-secondary"
                            }
                          >
                            {key.has(o) ? "✓ " : "• "}
                            {o}
                          </li>
                        ))}
                      </ul>
                    ) : null}
                  </div>
                );
              })}
            </CardContent>
          </Card>

          {(data.notSubmittedCount ?? 0) > 0 ? (
            <Card>
              <CardHeader>
                <CardTitle className="text-base">
                  Not submitted ({data.notSubmittedCount})
                </CardTitle>
              </CardHeader>
              <CardContent>
                {(data.notSubmitted?.length ?? 0) === 0 ? (
                  <p className="text-sm text-foreground-secondary">
                    {data.notSubmittedCount} certified agents have not submitted
                    yet.
                  </p>
                ) : (
                  <ul className="max-h-48 space-y-1 overflow-y-auto text-sm">
                    {data.notSubmitted!.map((a) => (
                      <li key={a.agentUserId}>
                        <span className="font-medium">{a.agentName}</span>
                        <span className="text-foreground-muted">
                          {a.agentCode ? ` · ${a.agentCode}` : ""} · {a.email}
                        </span>
                      </li>
                    ))}
                    {(data.notSubmittedCount ?? 0) >
                    (data.notSubmitted?.length ?? 0) ? (
                      <li className="text-xs text-foreground-muted">
                        Showing first {data.notSubmitted!.length} of{" "}
                        {data.notSubmittedCount}
                      </li>
                    ) : null}
                  </ul>
                )}
              </CardContent>
            </Card>
          ) : null}

          <Card>
            <CardHeader>
              <CardTitle className="text-base">Participants</CardTitle>
            </CardHeader>
            <CardContent>
              {data.meta.total === 0 ? (
                <p className="text-sm text-foreground-secondary">
                  No submissions yet.
                </p>
              ) : (
                <div className="space-y-3">
                  <div className="overflow-x-auto">
                    <table className="w-full min-w-[640px] text-left text-sm">
                      <thead>
                        <tr className="border-b border-border text-foreground-muted">
                          <th className="py-2 pr-3 font-medium">Agent</th>
                          <th className="py-2 pr-3 font-medium">Score</th>
                          <th className="py-2 pr-3 font-medium">%</th>
                          <th className="py-2 pr-3 font-medium">Submitted</th>
                          <th className="py-2 font-medium">Free text</th>
                        </tr>
                      </thead>
                      <tbody>
                        {data.participants.map((p) => (
                          <tr
                            key={p.id}
                            className="border-b border-border last:border-0"
                          >
                            <td className="py-2 pr-3">
                              <div className="font-medium">{p.agentName}</div>
                              <div className="text-xs text-foreground-muted">
                                {p.agentCode ? `${p.agentCode} · ` : ""}
                                {p.email}
                              </div>
                            </td>
                            <td className="py-2 pr-3 tabular-nums">
                              {p.scoreCorrect}/{p.scoreTotal}
                            </td>
                            <td className="py-2 pr-3 tabular-nums">
                              {p.percent}%
                            </td>
                            <td className="py-2 pr-3 text-foreground-muted">
                              {new Date(p.submittedAt).toLocaleString()}
                            </td>
                            <td className="py-2 text-foreground-secondary">
                              {Object.keys(p.freeText).length === 0
                                ? "—"
                                : Object.entries(p.freeText).map(
                                    ([qid, val]) => (
                                      <div key={qid} className="mb-1">
                                        <span className="text-xs text-foreground-muted">
                                          {data.questions.find(
                                            (q) => q.id === qid,
                                          )?.label ?? qid}
                                          :{" "}
                                        </span>
                                        {String(val)}
                                      </div>
                                    ),
                                  )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  {data.meta.totalPages > 1 ? (
                    <div className="flex items-center justify-between gap-3">
                      <p className="text-xs text-foreground-muted">
                        Page {data.meta.page} of {data.meta.totalPages}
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
                          disabled={page >= data.meta.totalPages}
                          onClick={() => setPage((p) => p + 1)}
                        >
                          Next
                        </Button>
                      </div>
                    </div>
                  ) : null}
                </div>
              )}
            </CardContent>
          </Card>
        </>
      )}

      {campaign ? (
        <EvaluationEditorDialog
          open={editOpen}
          onOpenChange={setEditOpen}
          campaign={campaign}
          onSaved={() => void load()}
        />
      ) : null}
    </div>
  );
}

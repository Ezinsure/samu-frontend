"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import { ErrorState } from "@/components/shared/error-state";
import { PageHeader } from "@/components/shared/page-header";
import { PermissionDenied } from "@/components/shared/permission-denied";
import { StatusBadge } from "@/components/shared/status-badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import {
  closeEvaluation,
  getEvaluationResults,
  publishEvaluation,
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

  const load = useCallback(async () => {
    if (!id) return;
    setLoading(true);
    setError(null);
    try {
      setData(await getEvaluationResults(id));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load results");
      setData(null);
    } finally {
      setLoading(false);
    }
  }, [id]);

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
    toast.success("Evaluation closed");
    void load();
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
                Close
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
          <div className="flex flex-wrap items-center gap-3 text-sm">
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
            <span className="text-foreground-muted">
              {data.participants.length} participant
              {data.participants.length === 1 ? "" : "s"}
              {campaign.averagePercent != null
                ? ` · avg ${campaign.averagePercent}%`
                : ""}
            </span>
            {campaign.externalLink ? (
              <a
                href={campaign.externalLink}
                target="_blank"
                rel="noreferrer"
                className="text-primary underline"
              >
                External form link
              </a>
            ) : null}
          </div>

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
            <CardContent className="space-y-2 text-sm">
              {data.questions.map((q, i) => (
                <div key={q.id} className="border-b border-border pb-2 last:border-0">
                  <p className="font-medium">
                    {i + 1}. {q.label}
                  </p>
                  <p className="text-xs text-foreground-muted">
                    {q.type}
                    {q.correctOption ? ` · correct: ${q.correctOption}` : ""}
                  </p>
                </div>
              ))}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">Participants</CardTitle>
            </CardHeader>
            <CardContent>
              {data.participants.length === 0 ? (
                <p className="text-sm text-foreground-secondary">
                  No submissions yet.
                </p>
              ) : (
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
                        <tr key={p.id} className="border-b border-border last:border-0">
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
                          <td className="py-2 pr-3 tabular-nums">{p.percent}%</td>
                          <td className="py-2 pr-3 text-foreground-muted">
                            {new Date(p.submittedAt).toLocaleString()}
                          </td>
                          <td className="py-2 text-foreground-secondary">
                            {Object.keys(p.freeText).length === 0
                              ? "—"
                              : Object.entries(p.freeText).map(([qid, val]) => (
                                  <div key={qid} className="mb-1">
                                    <span className="text-xs text-foreground-muted">
                                      {data.questions.find((q) => q.id === qid)
                                        ?.label ?? qid}
                                      :{" "}
                                    </span>
                                    {String(val)}
                                  </div>
                                ))}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </CardContent>
          </Card>
        </>
      )}
    </div>
  );
}

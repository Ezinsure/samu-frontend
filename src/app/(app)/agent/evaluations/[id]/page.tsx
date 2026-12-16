"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { ErrorState } from "@/components/shared/error-state";
import { PageHeader } from "@/components/shared/page-header";
import { PermissionDenied } from "@/components/shared/permission-denied";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { FormTabStep, tabAnswersComplete } from "@/features/visits/capture/form-tab-step";
import type { FormAnswerValue } from "@/features/visits/capture/types";
import type { FormTab } from "@/lib/api/form-templates";
import {
  getMyEvaluation,
  submitMyEvaluation,
  type EvaluationCampaign,
} from "@/lib/api/evaluations";
import { useAuth } from "@/lib/auth/auth-context";

export default function AgentEvaluationFillPage() {
  const { user } = useAuth();
  const params = useParams();
  const id = String(params.id ?? "");

  const [campaign, setCampaign] = useState<EvaluationCampaign | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [answers, setAnswers] = useState<Record<string, FormAnswerValue>>({});
  const [submitting, setSubmitting] = useState(false);

  const tabs = useMemo(() => {
    const raw = campaign?.tabs;
    if (!Array.isArray(raw)) return [] as FormTab[];
    return [...raw].sort((a, b) => a.sortOrder - b.sortOrder) as FormTab[];
  }, [campaign?.tabs]);

  const load = useCallback(async () => {
    if (!id) return;
    setLoading(true);
    setError(null);
    try {
      setCampaign(await getMyEvaluation(id));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load evaluation");
      setCampaign(null);
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    if (user?.role === "AGENT") void load();
  }, [user?.role, load]);

  if (user && user.role !== "AGENT") return <PermissionDenied />;

  const canSubmit =
    campaign?.status === "open" && !campaign.mySubmission && tabs.length > 0;

  const allComplete = tabs.every((tab) => tabAnswersComplete(tab, answers));

  async function onSubmit() {
    if (!canSubmit || !allComplete) {
      toast.error("Please answer all required questions");
      return;
    }
    setSubmitting(true);
    const result = await submitMyEvaluation(id, answers);
    setSubmitting(false);
    if (!result.ok) {
      toast.error("Submit failed", { description: result.error });
      return;
    }
    toast.success(result.data.message);
    void load();
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title={campaign?.title ?? "Evaluation"}
        description={
          campaign?.description ??
          "Answer each question. You will see your score right after submitting."
        }
        actions={
          <Button asChild size="sm" variant="secondary">
            <Link href="/agent/evaluations">Back</Link>
          </Button>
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
      ) : !campaign ? (
        <ErrorState title="Not found" description="Evaluation missing." />
      ) : campaign.mySubmission ? (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Your result</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-sm">
            <p className="text-2xl font-semibold tabular-nums">
              {campaign.mySubmission.percent}%
            </p>
            <p className="text-foreground-secondary">
              {campaign.mySubmission.scoreCorrect} of{" "}
              {campaign.mySubmission.scoreTotal} graded questions correct.
            </p>
            <p className="text-xs text-foreground-muted">
              Submitted{" "}
              {new Date(campaign.mySubmission.submittedAt).toLocaleString()}
            </p>
          </CardContent>
        </Card>
      ) : !canSubmit ? (
        <Card>
          <CardContent className="py-6 text-sm text-foreground-secondary">
            This evaluation is closed and you have not submitted.
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-6">
          {tabs.map((tab) => (
            <Card key={tab.id}>
              <CardHeader>
                <CardTitle className="text-base">{tab.title}</CardTitle>
              </CardHeader>
              <CardContent>
                <FormTabStep
                  tab={tab}
                  answers={answers}
                  onChange={(questionId, value) =>
                    setAnswers((prev) => ({ ...prev, [questionId]: value }))
                  }
                />
              </CardContent>
            </Card>
          ))}
          <Button
            type="button"
            disabled={submitting || !allComplete}
            onClick={() => void onSubmit()}
          >
            {submitting ? "Submitting…" : "Submit evaluation"}
          </Button>
        </div>
      )}
    </div>
  );
}

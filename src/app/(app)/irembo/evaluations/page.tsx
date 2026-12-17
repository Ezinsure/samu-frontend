"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import { ErrorState } from "@/components/shared/error-state";
import { FormField } from "@/components/shared/form-field";
import { PageHeader } from "@/components/shared/page-header";
import { PermissionDenied } from "@/components/shared/permission-denied";
import { StatusBadge } from "@/components/shared/status-badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import {
  createEvaluation,
  getEvaluationOverview,
  listEvaluations,
  type EvaluationCampaign,
  type EvaluationOverview,
} from "@/lib/api/evaluations";
import type { FormQuestion, FormTab } from "@/lib/api/form-templates";
import { useAuth } from "@/lib/auth/auth-context";

type DraftQuestion = {
  label: string;
  optionsText: string;
  correctOption: string;
  freeText: boolean;
};

function emptyQuestion(): DraftQuestion {
  return {
    label: "",
    optionsText: "Option A\nOption B\nOption C",
    correctOption: "Option A",
    freeText: false,
  };
}

function buildTabs(title: string, drafts: DraftQuestion[]): FormTab[] {
  const questions: FormQuestion[] = drafts
    .filter((d) => d.label.trim())
    .map((d, index) => {
      const id = `q${index + 1}`;
      if (d.freeText) {
        return {
          id,
          type: "long_text" as const,
          label: d.label.trim(),
          required: false,
          sortOrder: index,
        };
      }
      const options = d.optionsText
        .split("\n")
        .map((o) => o.trim())
        .filter(Boolean);
      return {
        id,
        type: "single_select" as const,
        label: d.label.trim(),
        required: true,
        options,
        sortOrder: index,
        correctOption: d.correctOption.trim() || options[0],
      };
    });

  return [
    {
      id: "main",
      title: title.trim() || "Evaluation",
      sortOrder: 0,
      questions,
    },
  ];
}

export default function IremboEvaluationsPage() {
  const { user } = useAuth();
  const canManage =
    user?.role === "IREMBO_PARTNER" ||
    user?.role === "ADMIN" ||
    user?.role === "OPERATIONS_MANAGER";

  const [rows, setRows] = useState<EvaluationCampaign[]>([]);
  const [overview, setOverview] = useState<EvaluationOverview | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [createOpen, setCreateOpen] = useState(false);
  const [creating, setCreating] = useState(false);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [externalLink, setExternalLink] = useState("");
  const [questions, setQuestions] = useState<DraftQuestion[]>([
    emptyQuestion(),
    emptyQuestion(),
  ]);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [list, ov] = await Promise.all([
        listEvaluations(),
        getEvaluationOverview(),
      ]);
      setRows(list);
      setOverview(ov);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load evaluations");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (canManage) void load();
  }, [canManage, load]);

  if (user && !canManage) return <PermissionDenied />;

  async function handleCreate() {
    const tabs = buildTabs(title, questions);
    if (!title.trim() || tabs[0]!.questions.length === 0) {
      toast.error("Add a title and at least one question");
      return;
    }
    setCreating(true);
    const result = await createEvaluation({
      title: title.trim(),
      description: description.trim() || undefined,
      externalLink: externalLink.trim() || undefined,
      tabs,
    });
    setCreating(false);
    if (!result.ok) {
      toast.error("Could not create evaluation", { description: result.error });
      return;
    }
    toast.success("Draft evaluation created");
    setCreateOpen(false);
    setTitle("");
    setDescription("");
    setExternalLink("");
    setQuestions([emptyQuestion(), emptyQuestion()]);
    void load();
  }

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
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <Stat label="Open" value={String(overview.openCampaigns)} />
          <Stat label="Closed" value={String(overview.closedCampaigns)} />
          <Stat
            label="Submissions"
            value={String(overview.totalSubmissions)}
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
            <Card key={row.id}>
              <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2 space-y-0 pb-2">
                <div>
                  <CardTitle className="text-base">
                    <Link
                      href={`/irembo/evaluations/${row.id}`}
                      className="hover:underline"
                    >
                      {row.title}
                    </Link>
                  </CardTitle>
                  <p className="text-xs text-foreground-muted">
                    {row.submissionCount ?? 0} submission
                    {(row.submissionCount ?? 0) === 1 ? "" : "s"}
                    {row.publishedAt
                      ? ` · published ${new Date(row.publishedAt).toLocaleDateString()}`
                      : " · draft"}
                  </p>
                </div>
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
              </CardHeader>
              {row.description ? (
                <CardContent className="pt-0 text-sm text-foreground-secondary">
                  {row.description}
                </CardContent>
              ) : null}
            </Card>
          ))}
        </div>
      )}

      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>New evaluation</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <FormField label="Title" htmlFor="eval-title" required>
              <Input
                id="eval-title"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Monthly service knowledge check"
              />
            </FormField>
            <FormField label="Description" htmlFor="eval-desc">
              <Textarea
                id="eval-desc"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                rows={2}
              />
            </FormField>
            <FormField
              label="Optional external form link"
              htmlFor="eval-link"
              hint="Google Form URL for WhatsApp broadcasts if needed."
            >
              <Input
                id="eval-link"
                value={externalLink}
                onChange={(e) => setExternalLink(e.target.value)}
                placeholder="https://forms.google.com/…"
              />
            </FormField>

            <div className="space-y-3">
              <p className="text-sm font-medium">Questions</p>
              {questions.map((q, index) => (
                <div
                  key={index}
                  className="space-y-2 rounded-[var(--radius-md)] border border-border p-3"
                >
                  <FormField
                    label={`Question ${index + 1}`}
                    htmlFor={`q-label-${index}`}
                  >
                    <Input
                      id={`q-label-${index}`}
                      value={q.label}
                      onChange={(e) => {
                        const next = [...questions];
                        next[index] = { ...q, label: e.target.value };
                        setQuestions(next);
                      }}
                    />
                  </FormField>
                  <label className="flex items-center gap-2 text-sm">
                    <input
                      type="checkbox"
                      checked={q.freeText}
                      onChange={(e) => {
                        const next = [...questions];
                        next[index] = { ...q, freeText: e.target.checked };
                        setQuestions(next);
                      }}
                    />
                    Free-text (comments / feedback)
                  </label>
                  {!q.freeText ? (
                    <>
                      <FormField
                        label="Options (one per line)"
                        htmlFor={`q-opts-${index}`}
                      >
                        <Textarea
                          id={`q-opts-${index}`}
                          value={q.optionsText}
                          onChange={(e) => {
                            const next = [...questions];
                            next[index] = {
                              ...q,
                              optionsText: e.target.value,
                            };
                            setQuestions(next);
                          }}
                          rows={3}
                        />
                      </FormField>
                      <FormField
                        label="Correct option (exact match)"
                        htmlFor={`q-correct-${index}`}
                      >
                        <Input
                          id={`q-correct-${index}`}
                          value={q.correctOption}
                          onChange={(e) => {
                            const next = [...questions];
                            next[index] = {
                              ...q,
                              correctOption: e.target.value,
                            };
                            setQuestions(next);
                          }}
                        />
                      </FormField>
                    </>
                  ) : null}
                </div>
              ))}
              <Button
                type="button"
                size="sm"
                variant="secondary"
                onClick={() => setQuestions((prev) => [...prev, emptyQuestion()])}
              >
                Add question
              </Button>
            </div>
          </div>
          <DialogFooter>
            <Button
              type="button"
              variant="secondary"
              onClick={() => setCreateOpen(false)}
            >
              Cancel
            </Button>
            <Button
              type="button"
              disabled={creating}
              onClick={() => void handleCreate()}
            >
              {creating ? "Creating…" : "Create draft"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <Card>
      <CardContent className="flex min-h-[104px] flex-col justify-between gap-3 px-5 py-5">
        <p className="text-xs font-medium uppercase tracking-wide text-foreground-muted">
          {label}
        </p>
        <p className="text-3xl font-semibold tabular-nums tracking-tight">
          {value}
        </p>
      </CardContent>
    </Card>
  );
}

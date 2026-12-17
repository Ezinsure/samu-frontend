"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import { EmptyState } from "@/components/shared/empty-state";
import { ErrorState } from "@/components/shared/error-state";
import { KpiCard } from "@/components/shared/kpi-card";
import { PageHeader } from "@/components/shared/page-header";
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
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import {
  createTrainingSession,
  listTrainingSessions,
  trainingAttendanceUrl,
  type TrainingSessionSummary,
} from "@/lib/api/training";
import { useAuth } from "@/lib/auth/auth-context";
import { apiRequest } from "@/lib/http/client";

const today = () => new Date().toISOString().slice(0, 10);

export default function TrainingPage() {
  const { user } = useAuth();
  const isAdmin = user?.role === "ADMIN";
  // Ops, MD and Irembo see everything but cannot create or change sessions.
  const canCreate =
    user?.role === "ADMIN" || user?.role === "TERRITORY_COORDINATOR";
  const isTc = user?.role === "TERRITORY_COORDINATOR";

  const [sessions, setSessions] = useState<TrainingSessionSummary[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const pageSize = 50;
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [createOpen, setCreateOpen] = useState(false);
  const [creating, setCreating] = useState(false);
  const [newTitle, setNewTitle] = useState("");
  const [newDate, setNewDate] = useState(today());
  const [emailAgents, setEmailAgents] = useState(true);

  const [uploadTitle, setUploadTitle] = useState("");
  const [uploadDate, setUploadDate] = useState(today());
  const [emailsText, setEmailsText] = useState("");
  const [uploading, setUploading] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const result = await listTrainingSessions({ page, pageSize });
      setSessions(result.data);
      setTotal(result.total);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load sessions");
    } finally {
      setLoading(false);
    }
  }, [page]);

  useEffect(() => {
    void load();
  }, [load]);

  async function onCreateSession(event: React.FormEvent) {
    event.preventDefault();
    setCreating(true);
    const result = await createTrainingSession({
      title: newTitle,
      sessionDate: newDate,
      emailAgents,
    });
    setCreating(false);
    if (!result.ok) {
      toast.error("Could not create session", { description: result.error });
      return;
    }
    toast.success(
      emailAgents
        ? "Session created — invite emails queued"
        : "Session created",
    );
    setNewTitle("");
    setEmailAgents(true);
    setCreateOpen(false);
    if (result.data.attendanceToken) {
      try {
        await navigator.clipboard.writeText(
          trainingAttendanceUrl(result.data.attendanceToken),
        );
        toast.success("Attendance link copied");
      } catch {
        // Clipboard can be blocked; the link is still on the session page.
      }
    }
    void load();
  }

  async function onUpload(event: React.FormEvent) {
    event.preventDefault();
    const emails = emailsText
      .split(/[\n,;]+/)
      .map((e) => e.trim())
      .filter(Boolean);
    setUploading(true);
    try {
      const result = await apiRequest<{
        matchedAgents: number;
        unmatchedEmails: string[];
      }>("/training/attendance/upload", {
        method: "POST",
        body: {
          title: uploadTitle || undefined,
          sessionDate: uploadDate,
          emails,
        },
      });
      toast.success(
        `Uploaded — matched ${result.matchedAgents}, unmatched ${result.unmatchedEmails.length}`,
      );
      setEmailsText("");
      void load();
    } catch (err) {
      toast.error("Upload failed", {
        description: err instanceof Error ? err.message : undefined,
      });
    } finally {
      setUploading(false);
    }
  }

  const rated = sessions.filter((s) => s.attendanceRate != null);
  const averageRate =
    rated.length === 0
      ? null
      : Math.round(
          (rated.reduce((sum, s) => sum + (s.attendanceRate ?? 0), 0) /
            rated.length) *
            10,
        ) / 10;
  const latest = sessions[0];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Training attendance"
        description={
          canCreate
            ? "Create a check-in link, then open a session to see who attended and who is missing."
            : "Training sessions and attendance across the agent network (read-only)."
        }
        actions={
          canCreate ? (
            <Button type="button" size="sm" onClick={() => setCreateOpen(true)}>
              Create training link
            </Button>
          ) : undefined
        }
      />

      {!loading && !error && sessions.length > 0 ? (
        <div className="grid gap-3 sm:grid-cols-3">
          <KpiCard title="Sessions" value={total} />
          <KpiCard
            title="Average attendance"
            value={averageRate != null ? `${averageRate}%` : "—"}
            context={isTc ? "Your agents only" : "Across the network"}
          />
          <KpiCard
            title="Latest session"
            value={
              latest?.attendanceRate != null ? `${latest.attendanceRate}%` : "—"
            }
            context={latest ? (latest.title ?? "Untitled") : undefined}
          />
        </div>
      ) : null}

      {loading ? (
        <Skeleton className="h-48 w-full" />
      ) : error ? (
        <ErrorState
          title="Could not load training sessions"
          description={error}
          onRetry={() => void load()}
        />
      ) : sessions.length === 0 ? (
        <EmptyState
          title="No training sessions yet"
          description={
            canCreate
              ? "Create a training link and share it so agents can check in."
              : "Sessions will appear here once they are created."
          }
        />
      ) : (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Sessions</CardTitle>
          </CardHeader>
          <CardContent className="divide-y divide-border">
            {sessions.map((row) => (
              <div
                key={row.id}
                className="flex flex-wrap items-center justify-between gap-3 py-3 first:pt-0 last:pb-0"
              >
                <div className="min-w-0">
                  <Link
                    href={`/training/${row.id}`}
                    className="text-sm font-medium text-primary-700 hover:underline dark:text-primary-300"
                  >
                    {row.title ?? "Untitled"}
                  </Link>
                  <p className="text-xs text-foreground-muted">
                    {row.sessionDate}
                    {row.createdByName ? ` · by ${row.createdByName}` : ""}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-3">
                  <p className="text-sm tabular-nums">
                    {row.attendedAgents}/{row.expectedAgents} agents
                    {row.attendanceRate != null ? (
                      <span className="ml-1 text-foreground-muted">
                        ({row.attendanceRate}%)
                      </span>
                    ) : null}
                  </p>
                  <StatusBadge
                    label={row.attendanceOpen ? "Link open" : "Link closed"}
                    tone={row.attendanceOpen ? "success" : "neutral"}
                    showIcon={false}
                  />
                  {row.attendanceToken ? (
                    <Button
                      type="button"
                      size="sm"
                      variant="secondary"
                      onClick={() => {
                        void navigator.clipboard.writeText(
                          trainingAttendanceUrl(row.attendanceToken!),
                        );
                        toast.success("Link copied");
                      }}
                    >
                      Copy link
                    </Button>
                  ) : null}
                  <Button asChild size="sm" variant="secondary">
                    <Link href={`/training/${row.id}`}>Open</Link>
                  </Button>
                </div>
              </div>
            ))}
            {total > pageSize ? (
              <div className="flex items-center justify-between gap-3 pt-3">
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
          </CardContent>
        </Card>
      )}

      {isAdmin ? (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Upload attendance emails</CardTitle>
          </CardHeader>
          <CardContent>
            <form className="space-y-3" onSubmit={(e) => void onUpload(e)}>
              <div className="space-y-1.5">
                <Label htmlFor="upload-title">Session title</Label>
                <Input
                  id="upload-title"
                  value={uploadTitle}
                  onChange={(e) => setUploadTitle(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="upload-date">Session date</Label>
                <Input
                  id="upload-date"
                  type="date"
                  value={uploadDate}
                  onChange={(e) => setUploadDate(e.target.value)}
                  required
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="upload-emails">Emails (one per line)</Label>
                <Textarea
                  id="upload-emails"
                  rows={6}
                  value={emailsText}
                  onChange={(e) => setEmailsText(e.target.value)}
                  required
                />
              </div>
              <Button type="submit" disabled={uploading}>
                {uploading ? "Uploading…" : "Upload"}
              </Button>
            </form>
          </CardContent>
        </Card>
      ) : null}

      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Create training link</DialogTitle>
          </DialogHeader>
          <form className="space-y-3" onSubmit={(e) => void onCreateSession(e)}>
            <div className="space-y-1.5">
              <Label htmlFor="new-session-title">Title</Label>
              <Input
                id="new-session-title"
                value={newTitle}
                onChange={(e) => setNewTitle(e.target.value)}
                required
                minLength={2}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="new-session-date">Session date</Label>
              <Input
                id="new-session-date"
                type="date"
                value={newDate}
                onChange={(e) => setNewDate(e.target.value)}
                required
              />
            </div>
            <label className="flex items-start gap-2 text-sm">
              <Checkbox
                checked={emailAgents}
                onCheckedChange={(v) => setEmailAgents(v === true)}
                className="mt-0.5"
              />
              <span>
                Email agents with the attendance link
                <span className="mt-0.5 block text-xs text-muted-foreground">
                  {isTc
                    ? "Sends to certified agents assigned to you who have an email."
                    : "Sends to certified agents with an email on file."}
                </span>
              </span>
            </label>
            <DialogFooter>
              <Button
                type="button"
                variant="secondary"
                onClick={() => setCreateOpen(false)}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={creating}>
                {creating ? "Creating…" : "Create & copy link"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}

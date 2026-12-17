"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import { ConfirmActionDialog } from "@/components/shared/confirm-action-dialog";
import { DataTable } from "@/components/shared/data-table";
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
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import {
  deleteTrainingSession,
  downloadTrainingSessionCsv,
  getTrainingSession,
  rotateTrainingLink,
  setAttendanceFollowUp,
  setTrainingAttendanceOpen,
  trainingAttendanceUrl,
  updateTrainingSession,
  type TrainingAttendee,
  type TrainingNoShow,
  type TrainingSessionDetail,
} from "@/lib/api/training";
import { useAuth } from "@/lib/auth/auth-context";

const PAGE_SIZE = 25;

/** Client-side paging for lists that arrive in one response. */
function Paged<T>({
  rows,
  render,
}: {
  rows: T[];
  render: (page: T[], controls: React.ReactNode) => React.ReactNode;
}) {
  const [page, setPage] = useState(1);
  const pages = Math.max(1, Math.ceil(rows.length / PAGE_SIZE));
  const current = Math.min(page, pages);
  const slice = rows.slice((current - 1) * PAGE_SIZE, current * PAGE_SIZE);
  const controls =
    rows.length > PAGE_SIZE ? (
      <div className="flex items-center justify-between pt-3">
        <p className="text-xs text-foreground-secondary">
          Page {current} of {pages} · {rows.length} rows
        </p>
        <div className="flex gap-2">
          <Button
            type="button"
            size="sm"
            variant="secondary"
            disabled={current <= 1}
            onClick={() => setPage(current - 1)}
          >
            Previous
          </Button>
          <Button
            type="button"
            size="sm"
            variant="secondary"
            disabled={current >= pages}
            onClick={() => setPage(current + 1)}
          >
            Next
          </Button>
        </div>
      </div>
    ) : null;
  return <>{render(slice, controls)}</>;
}

export default function TrainingSessionPage() {
  const { user } = useAuth();
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const id = String(params.id ?? "");

  const [data, setData] = useState<TrainingSessionDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const [editOpen, setEditOpen] = useState(false);
  const [editTitle, setEditTitle] = useState("");
  const [editDate, setEditDate] = useState("");
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [rotateOpen, setRotateOpen] = useState(false);
  const [noteFor, setNoteFor] = useState<TrainingAttendee | null>(null);
  const [noteText, setNoteText] = useState("");

  // Notes are editable by Admin and TCs (the API also checks the TC owns the agent).
  const canNote = user?.role === "ADMIN" || user?.role === "TERRITORY_COORDINATOR";
  const showUnmatched = user?.role !== "TERRITORY_COORDINATOR";

  const load = useCallback(async () => {
    if (!id) return;
    setLoading(true);
    setError(null);
    try {
      setData(await getTrainingSession(id));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load session");
      setData(null);
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    void load();
  }, [load]);

  const session = data?.session;
  const canManage = Boolean(session?.canManage);
  const link = session?.attendanceToken
    ? trainingAttendanceUrl(session.attendanceToken)
    : null;

  async function run<T>(
    action: () => Promise<{ ok: true; data: T } | { ok: false; error: string }>,
    success: string,
    failure: string,
    /** Return `false` to skip the reload (e.g. after navigating away). */
    after?: () => boolean | void,
  ) {
    setBusy(true);
    const result = await action();
    setBusy(false);
    if (!result.ok) {
      toast.error(failure, { description: result.error });
      return;
    }
    toast.success(success);
    if (after?.() === false) return;
    void load();
  }

  async function copyLink() {
    if (!link) return;
    try {
      await navigator.clipboard.writeText(link);
      toast.success("Link copied");
    } catch {
      toast.error("Could not copy — select the link and copy it manually");
    }
  }

  async function onExport() {
    try {
      await downloadTrainingSessionCsv(id);
    } catch (err) {
      toast.error("Export failed", {
        description: err instanceof Error ? err.message : undefined,
      });
    }
  }

  const attendedColumns = [
    {
      id: "agent",
      header: "Agent",
      cell: (row: TrainingAttendee) => (
        <Link
          href={`/agents/${row.agentId}`}
          className="font-medium text-primary-700 hover:underline dark:text-primary-300"
        >
          {row.name}
          <span className="ml-1 font-normal text-foreground-muted">
            {row.code}
          </span>
        </Link>
      ),
    },
    { id: "email", header: "Email", cell: (row: TrainingAttendee) => row.email },
    {
      id: "tc",
      header: "Coordinator",
      cell: (row: TrainingAttendee) => row.tcName ?? "—",
    },
    {
      id: "at",
      header: "Checked in",
      cell: (row: TrainingAttendee) =>
        row.checkedInAt ? new Date(row.checkedInAt).toLocaleString() : "—",
    },
    {
      id: "note",
      header: "Follow-up",
      cell: (row: TrainingAttendee) => (
        <div className="flex items-center gap-2">
          <span className="text-foreground-secondary">
            {row.followUpNote ?? "—"}
          </span>
          {canNote ? (
            <Button
              type="button"
              size="sm"
              variant="ghost"
              onClick={() => {
                setNoteFor(row);
                setNoteText(row.followUpNote ?? "");
              }}
            >
              {row.followUpNote ? "Edit" : "Add note"}
            </Button>
          ) : null}
        </div>
      ),
    },
  ];

  const missingColumns = [
    {
      id: "agent",
      header: "Agent",
      cell: (row: TrainingNoShow) => (
        <Link
          href={`/agents/${row.agentId}`}
          className="font-medium text-primary-700 hover:underline dark:text-primary-300"
        >
          {row.name}
          <span className="ml-1 font-normal text-foreground-muted">
            {row.code}
          </span>
        </Link>
      ),
    },
    { id: "phone", header: "Phone", cell: (row: TrainingNoShow) => row.phone },
    {
      id: "email",
      header: "Email",
      cell: (row: TrainingNoShow) => row.email ?? "—",
    },
    {
      id: "tc",
      header: "Coordinator",
      cell: (row: TrainingNoShow) => row.tcName ?? "—",
    },
    { id: "status", header: "Status", cell: (row: TrainingNoShow) => row.status },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title={session?.title ?? "Training session"}
        description={
          session
            ? `${session.sessionDate}${session.createdByName ? ` · created by ${session.createdByName}` : ""}`
            : undefined
        }
        actions={
          <div className="flex flex-wrap gap-2">
            <Button asChild size="sm" variant="secondary">
              <Link href="/training">Back</Link>
            </Button>
            {data ? (
              <Button
                type="button"
                size="sm"
                variant="secondary"
                onClick={() => void onExport()}
              >
                Export CSV
              </Button>
            ) : null}
            {canManage && session ? (
              <Button
                type="button"
                size="sm"
                variant="secondary"
                onClick={() => {
                  setEditTitle(session.title ?? "");
                  setEditDate(session.sessionDate);
                  setEditOpen(true);
                }}
              >
                Edit
              </Button>
            ) : null}
          </div>
        }
      />

      {loading ? (
        <Skeleton className="h-64 w-full" />
      ) : error ? (
        <ErrorState
          title="Could not load session"
          description={error}
          onRetry={() => void load()}
        />
      ) : !data || !session ? (
        <ErrorState title="Not found" description="This session does not exist." />
      ) : (
        <>
          <div className="grid gap-3 sm:grid-cols-3">
            <KpiCard title="Attended" value={data.stats.attendedAgents} />
            <KpiCard title="Missing" value={data.missing.length} />
            <KpiCard
              title="Attendance rate"
              value={
                data.stats.attendanceRate != null
                  ? `${data.stats.attendanceRate}%`
                  : "—"
              }
              context={`${data.stats.attendedAgents} of ${data.stats.expectedAgents} agents`}
            />
          </div>

          {canManage ? (
            <Card>
              <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2 space-y-0">
                <CardTitle className="text-base">Check-in link</CardTitle>
                <StatusBadge
                  label={session.attendanceOpen ? "Open" : "Closed"}
                  tone={session.attendanceOpen ? "success" : "neutral"}
                  showIcon={false}
                />
              </CardHeader>
              <CardContent className="space-y-3">
                {link ? (
                  <Input readOnly value={link} onFocus={(e) => e.target.select()} />
                ) : null}
                <p className="text-xs text-foreground-muted">
                  Agents must be signed in to their agent account to check in.
                  Close the link when the session ends.
                </p>
                <div className="flex flex-wrap gap-2">
                  <Button
                    type="button"
                    size="sm"
                    variant="secondary"
                    onClick={() => void copyLink()}
                  >
                    Copy link
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="secondary"
                    disabled={busy}
                    onClick={() =>
                      void run(
                        () =>
                          setTrainingAttendanceOpen(id, !session.attendanceOpen),
                        session.attendanceOpen
                          ? "Check-in closed"
                          : "Check-in opened",
                        "Could not update the link",
                      )
                    }
                  >
                    {session.attendanceOpen ? "Close check-in" : "Reopen check-in"}
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="secondary"
                    disabled={busy}
                    onClick={() => setRotateOpen(true)}
                  >
                    New link
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="destructive"
                    disabled={busy}
                    onClick={() => setDeleteOpen(true)}
                  >
                    Delete session
                  </Button>
                </div>
              </CardContent>
            </Card>
          ) : null}

          <Card>
            <CardHeader>
              <CardTitle className="text-base">
                Attended ({data.attended.length})
              </CardTitle>
            </CardHeader>
            <CardContent>
              <Paged
                rows={data.attended}
                render={(page, controls) => (
                  <>
                    <DataTable
                      data={page}
                      columns={attendedColumns}
                      getRowId={(row) => row.attendanceId}
                      pageSize={PAGE_SIZE}
                      emptyTitle="Nobody has checked in yet"
                      emptyDescription="Attendance appears here as agents check in."
                    />
                    {controls}
                  </>
                )}
              />
              {showUnmatched && data.unmatchedEmails.length > 0 ? (
                <div className="mt-4 rounded-[var(--radius-md)] border border-border p-3">
                  <p className="text-sm font-medium">
                    Emails not matched to an agent ({data.unmatchedEmails.length})
                  </p>
                  <p className="mt-1 break-words text-xs text-foreground-secondary">
                    {data.unmatchedEmails.join(", ")}
                  </p>
                </div>
              ) : null}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">
                Missing ({data.missing.length})
              </CardTitle>
            </CardHeader>
            <CardContent>
              <Paged
                rows={data.missing}
                render={(page, controls) => (
                  <>
                    <DataTable
                      data={page}
                      columns={missingColumns}
                      getRowId={(row) => row.agentId}
                      pageSize={PAGE_SIZE}
                      emptyTitle="Everyone attended"
                      emptyDescription="No agents are missing from this session."
                    />
                    {controls}
                  </>
                )}
              />
            </CardContent>
          </Card>
        </>
      )}

      <Dialog open={editOpen} onOpenChange={setEditOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Edit session</DialogTitle>
          </DialogHeader>
          <form
            className="space-y-3"
            onSubmit={(e) => {
              e.preventDefault();
              void run(
                () =>
                  updateTrainingSession(id, {
                    title: editTitle,
                    sessionDate: editDate,
                  }),
                "Session updated",
                "Could not update session",
                () => setEditOpen(false),
              );
            }}
          >
            <div className="space-y-1.5">
              <Label htmlFor="edit-title">Title</Label>
              <Input
                id="edit-title"
                value={editTitle}
                onChange={(e) => setEditTitle(e.target.value)}
                required
                minLength={2}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="edit-date">Session date</Label>
              <Input
                id="edit-date"
                type="date"
                value={editDate}
                onChange={(e) => setEditDate(e.target.value)}
                required
              />
            </div>
            <DialogFooter>
              <Button
                type="button"
                variant="secondary"
                onClick={() => setEditOpen(false)}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={busy}>
                Save
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog open={noteFor != null} onOpenChange={(o) => !o && setNoteFor(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Follow-up note · {noteFor?.name}</DialogTitle>
          </DialogHeader>
          <Textarea
            rows={4}
            maxLength={2000}
            value={noteText}
            onChange={(e) => setNoteText(e.target.value)}
            placeholder="What needs follow-up with this agent?"
          />
          <DialogFooter>
            <Button
              type="button"
              variant="secondary"
              onClick={() => setNoteFor(null)}
            >
              Cancel
            </Button>
            <Button
              type="button"
              disabled={busy}
              onClick={() =>
                void run(
                  () => setAttendanceFollowUp(noteFor!.attendanceId, noteText.trim()),
                  "Note saved",
                  "Could not save note",
                  () => setNoteFor(null),
                )
              }
            >
              Save note
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <ConfirmActionDialog
        open={rotateOpen}
        onOpenChange={setRotateOpen}
        title="Create a new check-in link?"
        description="The current link stops working immediately and the new link is opened for check-in. Agents already checked in are not affected."
        confirmLabel="Create new link"
        busy={busy}
        onConfirm={() =>
          run(
            () => rotateTrainingLink(id),
            "New link created",
            "Could not create a new link",
            () => setRotateOpen(false),
          )
        }
      />

      <ConfirmActionDialog
        open={deleteOpen}
        onOpenChange={setDeleteOpen}
        title="Delete this session?"
        description="This removes the session and all of its attendance records. This cannot be undone."
        confirmLabel="Delete session"
        destructive
        busy={busy}
        onConfirm={() =>
          run(
            () => deleteTrainingSession(id),
            "Session deleted",
            "Could not delete session",
            () => {
              router.push("/training");
              return false;
            },
          )
        }
      />
    </div>
  );
}

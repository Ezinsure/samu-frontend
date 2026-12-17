"use client";

import { useCallback, useEffect, useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import { toast } from "sonner";
import { ErrorState } from "@/components/shared/error-state";
import { PageHeader } from "@/components/shared/page-header";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Skeleton } from "@/components/ui/skeleton";
import { useAuth } from "@/lib/auth/auth-context";
import { apiRequest } from "@/lib/http/client";

interface SessionPayload {
  id: string;
  title: string | null;
  sessionDate: string;
  attendanceOpen: boolean;
  alreadyCheckedIn: boolean;
  attendanceCount: number;
  monthlyAttendanceCount?: number;
  monthlyCap?: number;
  monthlyCapReached?: boolean;
}

export default function TrainingAttendPage() {
  const params = useParams<{ token: string }>();
  const token = params.token;
  const { user } = useAuth();
  const [session, setSession] = useState<SessionPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [done, setDone] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await apiRequest<SessionPayload>(
        `/training/sessions/by-token/${encodeURIComponent(token)}`,
      );
      setSession(data);
      setDone(data.alreadyCheckedIn);
      if (
        data.attendanceOpen &&
        !data.alreadyCheckedIn &&
        !data.monthlyCapReached
      ) {
        setConfirmOpen(true);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Link not found");
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    void load();
  }, [load]);

  async function checkIn() {
    setSubmitting(true);
    try {
      await apiRequest("/training/attendance/check-in", {
        method: "POST",
        body: { token },
      });
      toast.success("Attendance recorded");
      setDone(true);
      setConfirmOpen(false);
      void load();
    } catch (err) {
      toast.error("Could not check in", {
        description: err instanceof Error ? err.message : undefined,
      });
    } finally {
      setSubmitting(false);
    }
  }

  if (user && user.role !== "AGENT") {
    return (
      <div className="space-y-6">
        <PageHeader
          title="Training attendance"
          description="This check-in link is for agent accounts."
        />
        <Card>
          <CardContent className="py-6 text-sm text-foreground-secondary">
            Sign in with the agent portal account linked to your network profile
            to mark attendance.
          </CardContent>
        </Card>
      </div>
    );
  }

  const canCheckIn =
    Boolean(session?.attendanceOpen) &&
    !done &&
    !session?.monthlyCapReached;

  return (
    <div className="mx-auto max-w-lg space-y-6">
      <PageHeader
        title="Mark attendance"
        description="One-click check-in for today's training or meeting."
      />

      {loading ? (
        <Skeleton className="h-40 w-full" />
      ) : error ? (
        <ErrorState
          title="Attendance link unavailable"
          description={error}
          onRetry={() => void load()}
        />
      ) : session ? (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">
              {session.title ?? "Training session"}
            </CardTitle>
            <p className="text-sm text-foreground-muted">
              {session.sessionDate} · {session.attendanceCount} checked in
            </p>
          </CardHeader>
          <CardContent className="space-y-4">
            {!session.attendanceOpen ? (
              <p className="text-sm text-foreground-secondary">
                This attendance link is closed.
              </p>
            ) : done ? (
              <p className="text-sm text-success">
                You are checked in for this session.
              </p>
            ) : session.monthlyCapReached ? (
              <p className="text-sm text-danger">
                You already attended {session.monthlyCap ?? 4} sessions from
                this trainer this month
                {session.monthlyAttendanceCount != null
                  ? ` (${session.monthlyAttendanceCount}/${session.monthlyCap ?? 4})`
                  : ""}
                . Ask your TC or Admin if you need another exception.
              </p>
            ) : (
              <Button
                type="button"
                disabled={submitting}
                autoFocus
                onClick={() => setConfirmOpen(true)}
              >
                I attended — check in
              </Button>
            )}
            <Button asChild variant="secondary" size="sm">
              <Link href="/agent">Back to agent portal</Link>
            </Button>
          </CardContent>
        </Card>
      ) : null}

      <Dialog open={confirmOpen && canCheckIn} onOpenChange={setConfirmOpen}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>Confirm attendance?</DialogTitle>
            <DialogDescription>
              Mark yourself present for{" "}
              <span className="font-medium text-foreground">
                {session?.title ?? "this training session"}
              </span>{" "}
              on {session?.sessionDate}.
              {session?.monthlyAttendanceCount != null &&
              session.monthlyCap != null ? (
                <>
                  {" "}
                  You have attended {session.monthlyAttendanceCount} of{" "}
                  {session.monthlyCap} sessions from this trainer this month.
                </>
              ) : null}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              type="button"
              variant="secondary"
              disabled={submitting}
              onClick={() => setConfirmOpen(false)}
            >
              Not now
            </Button>
            <Button
              type="button"
              disabled={submitting}
              autoFocus
              onClick={() => void checkIn()}
            >
              {submitting ? "Checking in…" : "Confirm check-in"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { PageHeader } from "@/components/shared/page-header";
import { EmptyState } from "@/components/shared/empty-state";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { useAuth } from "@/lib/auth/auth-context";
import { apiRequest } from "@/lib/http/client";
import { listMyEvaluations, type AgentEvaluationListItem } from "@/lib/api/evaluations";

interface AttendanceRow {
  id: string;
  sessionId: string;
  title: string | null;
  sessionDate: string;
  checkedInAt?: string;
}

export default function AgentPortalPage() {
  const { user } = useAuth();
  const [rows, setRows] = useState<AttendanceRow[]>([]);
  const [evals, setEvals] = useState<AgentEvaluationListItem[]>([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [attendance, evaluations] = await Promise.all([
        apiRequest<AttendanceRow[]>("/training/me/attendance").catch(() => []),
        listMyEvaluations().catch(() => [] as AgentEvaluationListItem[]),
      ]);
      setRows(attendance);
      setEvals(evaluations);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const openEvals = evals.filter((e) => e.canSubmit);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Agent portal"
        description="Confirm field visits, complete evaluations, and manage training attendance."
      />
      <Card>
        <CardHeader>
          <CardTitle>Signed in as</CardTitle>
        </CardHeader>
        <CardContent className="text-sm text-foreground-secondary">
          {user?.name} ({user?.email})
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="flex flex-row items-center justify-between space-y-0">
          <CardTitle className="text-base">Visit confirmations</CardTitle>
          <Button asChild size="sm" variant="secondary">
            <Link href="/agent/visits">Open visits</Link>
          </Button>
        </CardHeader>
        <CardContent className="text-sm text-foreground-secondary">
          When a coordinator records a visit, you get an email with a secure
          link to confirm or dispute — no sign-in required. You can also respond
          here after signing in.
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="flex flex-row items-center justify-between space-y-0">
          <CardTitle className="text-base">Work location</CardTitle>
          <Button asChild size="sm" variant="secondary">
            <Link href="/agent/location">Request move</Link>
          </Button>
        </CardHeader>
        <CardContent className="text-sm text-foreground-secondary">
          District or cell changes need Admin or destination TC approval before
          they apply.
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="flex flex-row items-center justify-between space-y-0">
          <CardTitle className="text-base">Evaluations</CardTitle>
          <Button asChild size="sm" variant="secondary">
            <Link href="/agent/evaluations">View all</Link>
          </Button>
        </CardHeader>
        <CardContent>
          {loading ? (
            <Skeleton className="h-16 w-full" />
          ) : openEvals.length === 0 ? (
            <p className="text-sm text-foreground-secondary">
              No open evaluations right now.
            </p>
          ) : (
            <ul className="space-y-2 text-sm">
              {openEvals.map((row) => (
                <li
                  key={row.id}
                  className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-2 last:border-0"
                >
                  <span className="font-medium">{row.title}</span>
                  <Button asChild size="sm">
                    <Link href={`/agent/evaluations/${row.id}`}>Take now</Link>
                  </Button>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="flex flex-row items-center justify-between space-y-0">
          <CardTitle className="text-base">Training attendance</CardTitle>
          <Button asChild size="sm" variant="secondary">
            <Link href="/agent/attendance">View all</Link>
          </Button>
        </CardHeader>
        <CardContent>
          {loading ? (
            <Skeleton className="h-24 w-full" />
          ) : rows.length === 0 ? (
            <EmptyState
              title="No attendance yet"
              description="When your coordinator shares a training check-in link, open it while signed in to mark that you attended."
            />
          ) : (
            <ul className="space-y-2 text-sm">
              {rows.slice(0, 5).map((row) => (
                <li
                  key={row.id}
                  className="flex flex-wrap justify-between gap-2 border-b border-border pb-2 last:border-0"
                >
                  <span className="font-medium">
                    {row.title ?? "Training session"}
                  </span>
                  <span className="text-foreground-muted">{row.sessionDate}</span>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

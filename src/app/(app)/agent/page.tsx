"use client";

import { useCallback, useEffect, useState } from "react";
import { PageHeader } from "@/components/shared/page-header";
import { EmptyState } from "@/components/shared/empty-state";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { useAuth } from "@/lib/auth/auth-context";
import { apiRequest } from "@/lib/http/client";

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
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      setRows(await apiRequest<AttendanceRow[]>("/training/me/attendance"));
    } catch {
      setRows([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Agent portal"
        description="Your training attendance history. Use the check-in link from your coordinator to mark a new session."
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
        <CardHeader>
          <CardTitle className="text-base">Training history</CardTitle>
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
              {rows.map((row) => (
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

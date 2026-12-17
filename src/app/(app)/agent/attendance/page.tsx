"use client";

import { ErrorState } from "@/components/shared/error-state";
import { PageHeader } from "@/components/shared/page-header";
import { Skeleton } from "@/components/ui/skeleton";
import { AttendanceHistory } from "@/features/training/attendance-history";
import { useAuth } from "@/lib/auth/auth-context";
import { getMyAttendanceSummary } from "@/lib/api/training";
import { useAsyncData } from "@/lib/hooks/use-async-data";

/** The signed-in agent's own training attendance: rate, history and missed sessions. */
export default function AgentAttendancePage() {
  const { user } = useAuth();
  const state = useAsyncData(
    () => getMyAttendanceSummary(),
    `my-attendance:${user?.userId}`,
    { enabled: Boolean(user) },
  );

  return (
    <div className="space-y-6">
      <PageHeader
        title="My attendance"
        description="Training sessions you attended or missed. Check in with the link your coordinator shares at each session."
      />

      {state.error ? (
        <ErrorState
          title="Could not load your attendance"
          description={state.error}
          onRetry={state.reload}
        />
      ) : state.loading || !state.data ? (
        <Skeleton className="h-80 w-full" />
      ) : (
        <AttendanceHistory
          data={state.data}
          emptyDescription="When your coordinator runs a training session it will show up here."
        />
      )}
    </div>
  );
}

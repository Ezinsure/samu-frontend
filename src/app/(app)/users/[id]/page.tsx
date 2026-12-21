"use client";

import { Suspense, useEffect } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { EmptyState } from "@/components/shared/empty-state";
import { ErrorState } from "@/components/shared/error-state";
import { PermissionDenied } from "@/components/shared/permission-denied";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { UserDetailView } from "@/features/users/user-detail-view";
import { canManageUsers, getUser } from "@/lib/api/users";
import { useAuth } from "@/lib/auth/auth-context";
import { useAsyncData } from "@/lib/hooks/use-async-data";

/** Loads one managed user and redirects agent logins to the network profile. */
function UserDetailPageInner() {
  const { user: viewer } = useAuth();
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const id = String(params.id ?? "");
  const { data, loading, error, reload } = useAsyncData(
    () => getUser(id),
    `user:${viewer?.userId}:${id}`,
    { enabled: Boolean(viewer) && Boolean(id) && canManageUsers(viewer) },
  );

  useEffect(() => {
    if (data?.role === "AGENT" && data.agentId) {
      router.replace(`/agents/${data.agentId}`);
    }
  }, [data, router]);

  if (viewer && !canManageUsers(viewer)) return <PermissionDenied />;

  if (error) {
    return (
      <ErrorState
        title="Could not load this user"
        description={error}
        onRetry={reload}
      />
    );
  }

  if (loading || !data) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-16 w-full" />
        <Skeleton className="h-64 w-full" />
      </div>
    );
  }

  if (data.role === "AGENT" && data.agentId) {
    return (
      <EmptyState
        title="Opening agent profile"
        description="Agent logins use the network profile for visits and assignment history."
        action={
          <Button asChild>
            <Link href={`/agents/${data.agentId}`}>Open agent</Link>
          </Button>
        }
      />
    );
  }

  return <UserDetailView user={data} onUserChanged={reload} />;
}

export default function UserDetailPage() {
  return (
    <Suspense
      fallback={
        <div className="space-y-4">
          <Skeleton className="h-16 w-full" />
          <Skeleton className="h-64 w-full" />
        </div>
      }
    >
      <UserDetailPageInner />
    </Suspense>
  );
}

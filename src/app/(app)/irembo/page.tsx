"use client";

import Link from "next/link";
import { PageHeader } from "@/components/shared/page-header";
import { PermissionDenied } from "@/components/shared/permission-denied";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useAuth } from "@/lib/auth/auth-context";

export default function IremboPortalPage() {
  const { user } = useAuth();
  if (user && user.role !== "IREMBO_PARTNER" && user.role !== "ADMIN") {
    return <PermissionDenied />;
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Irembo portal"
        description="Partner overview for agent performance, visits, evaluations, and form templates."
      />

      <div className="grid gap-4 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Network</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3 text-sm text-foreground-secondary">
            <p>
              Review certified and candidate agents, including registration
              details and NID where authorised.
            </p>
            <Button asChild size="sm" variant="secondary">
              <Link href="/agents">Open agents</Link>
            </Button>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Field visits</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3 text-sm text-foreground-secondary">
            <p>
              Browse TC visit reports. Dynamic visit question tabs authored by
              Irembo will replace the interim branding checklist.
            </p>
            <Button asChild size="sm" variant="secondary">
              <Link href="/visits">Open visits</Link>
            </Button>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Evaluations</CardTitle>
          </CardHeader>
          <CardContent className="text-sm text-foreground-secondary">
            Native evaluation campaigns and result dashboards will land in a
            later phase. Broadcasts with external form links can bridge until
            then.
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Visit form builder</CardTitle>
          </CardHeader>
          <CardContent className="text-sm text-foreground-secondary">
            Publish versioned tabs and question widgets that TCs see when
            capturing a visit. Scaffolding is in place; the builder ships next.
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

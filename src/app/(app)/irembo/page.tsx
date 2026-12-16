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
              Browse TC visit reports and the published visit question tabs used
              during capture.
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
          <CardContent className="space-y-3 text-sm text-foreground-secondary">
            <p>
              Build native evaluation campaigns, publish for agents, review
              scores and free-text answers, and broadcast optional Google links.
            </p>
            <Button asChild size="sm" variant="secondary">
              <Link href="/irembo/evaluations">Open evaluations</Link>
            </Button>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Visit form builder</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3 text-sm text-foreground-secondary">
            <p>
              Publish versioned tabs and question widgets that TCs see when
              capturing a visit.
            </p>
            <Button asChild size="sm" variant="secondary">
              <Link href="/irembo/visit-forms">Open visit forms</Link>
            </Button>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Broadcasts</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3 text-sm text-foreground-secondary">
            <p>
              Email agents about a new evaluation (include the SAMU link or an
              external Google Form URL from the campaign).
            </p>
            <Button asChild size="sm" variant="secondary">
              <Link href="/broadcasts">Open broadcasts</Link>
            </Button>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Agent movements</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3 text-sm text-foreground-secondary">
            <p>
              Review approved district and cell moves, filter by period, and
              export CSV for partner reporting.
            </p>
            <Button asChild size="sm" variant="secondary">
              <Link href="/irembo/movements">Open movements</Link>
            </Button>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

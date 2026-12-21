"use client";

import Link from "next/link";
import { PageHeader } from "@/components/shared/page-header";
import { PermissionDenied } from "@/components/shared/permission-denied";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { IremboPerformanceReport } from "@/features/irembo/performance-report";
import { useAuth } from "@/lib/auth/auth-context";

const SHORTCUTS = [
  {
    title: "Agents",
    description: "Directory, NID where authorised, and portal account status.",
    href: "/agents",
  },
  {
    title: "Field visits",
    description: "TC visit reports without GPS or validation evidence.",
    href: "/visits",
  },
  {
    title: "Evaluations",
    description: "Campaigns, scores, free-text answers, and broadcasts.",
    href: "/irembo/evaluations",
  },
  {
    title: "Training",
    description: "Session attendance rates and missing-agent lists.",
    href: "/training",
  },
  {
    title: "Visit forms",
    description: "Versioned tabs TCs use when capturing a visit.",
    href: "/irembo/visit-forms",
  },
  {
    title: "Movements",
    description: "Approved district and cell moves with CSV export.",
    href: "/irembo/movements",
  },
] as const;

export default function IremboPortalPage() {
  const { user } = useAuth();
  const canView =
    user?.role === "IREMBO_PARTNER" ||
    user?.role === "ADMIN" ||
    user?.role === "OPERATIONS_MANAGER" ||
    user?.role === "MD_VIEWER";

  if (user && !canView) {
    return <PermissionDenied />;
  }

  return (
    <div className="space-y-8">
      <PageHeader
        title="Irembo portal"
        description="Agent performance across visits, training attendance, and evaluations — plus shortcuts to partner tools."
      />

      <section className="space-y-3">
        <h2 className="text-sm font-semibold tracking-wide text-foreground-secondary uppercase">
          Performance report
        </h2>
        <IremboPerformanceReport viewer={user} />
      </section>

      <section className="space-y-3">
        <h2 className="text-sm font-semibold tracking-wide text-foreground-secondary uppercase">
          Shortcuts
        </h2>
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {SHORTCUTS.map((item) => (
            <Card key={item.href}>
              <CardHeader>
                <CardTitle className="text-base">{item.title}</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3 text-sm text-foreground-secondary">
                <p>{item.description}</p>
                <Button asChild size="sm" variant="secondary">
                  <Link href={item.href}>Open</Link>
                </Button>
              </CardContent>
            </Card>
          ))}
        </div>
      </section>
    </div>
  );
}

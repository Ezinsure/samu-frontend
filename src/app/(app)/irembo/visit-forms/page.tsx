"use client";

import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import { ErrorState } from "@/components/shared/error-state";
import { PageHeader } from "@/components/shared/page-header";
import { PermissionDenied } from "@/components/shared/permission-denied";
import { StatusBadge } from "@/components/shared/status-badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import {
  createFormTemplate,
  listFormTemplates,
  publishFormTemplate,
  type FormTemplate,
} from "@/lib/api/form-templates";
import { useAuth } from "@/lib/auth/auth-context";

export default function IremboVisitFormsPage() {
  const { user } = useAuth();
  const canManage =
    user?.role === "IREMBO_PARTNER" ||
    user?.role === "ADMIN" ||
    user?.role === "OPERATIONS_MANAGER";

  const [rows, setRows] = useState<FormTemplate[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setRows(await listFormTemplates({ purpose: "visit" }));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load templates");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (canManage) void load();
  }, [canManage, load]);

  if (user && !canManage) return <PermissionDenied />;

  async function seedStarter() {
    setCreating(true);
    const result = await createFormTemplate({
      key: `visit-starter-${Date.now().toString(36)}`,
      title: "TC visit questions",
      description: "Starter visit form — edit tabs and publish when ready.",
      purpose: "visit",
      tabs: [
        {
          id: "branding",
          title: "Branding",
          sortOrder: 0,
          questions: [
            {
              id: "jacket",
              type: "yes_no",
              label: "Jacket visible?",
              required: true,
              sortOrder: 0,
            },
            {
              id: "badge",
              type: "yes_no",
              label: "Badge visible?",
              required: true,
              sortOrder: 1,
            },
            {
              id: "tariff",
              type: "yes_no",
              label: "Tariff visible?",
              required: true,
              sortOrder: 2,
            },
          ],
        },
      ],
    });
    setCreating(false);
    if (!result.ok) {
      toast.error("Could not create template", { description: result.error });
      return;
    }
    toast.success("Draft visit template created");
    void load();
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Visit forms"
        description="Create and publish the question tabs Territory Coordinators see when capturing visits."
        actions={
          <Button
            type="button"
            size="sm"
            disabled={creating}
            onClick={() => void seedStarter()}
          >
            {creating ? "Creating…" : "New draft from branding starter"}
          </Button>
        }
      />

      {loading ? (
        <Skeleton className="h-40 w-full" />
      ) : error ? (
        <ErrorState
          title="Could not load templates"
          description={error}
          onRetry={() => void load()}
        />
      ) : rows.length === 0 ? (
        <Card>
          <CardContent className="py-8 text-sm text-foreground-secondary">
            No visit templates yet. Create a branding starter draft, then publish
            it when the questions are ready for TCs.
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-3">
          {rows.map((row) => (
            <Card key={row.id}>
              <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2 space-y-0 pb-2">
                <div>
                  <CardTitle className="text-base">{row.title}</CardTitle>
                  <p className="text-xs text-foreground-muted">
                    {row.key}
                    {row.latestVersion
                      ? ` · v${row.latestVersion.version}`
                      : ""}
                    {row.latestVersion?.tabs
                      ? ` · ${row.latestVersion.tabs.length} tab(s)`
                      : ""}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <StatusBadge
                    label={row.status}
                    tone={
                      row.status === "published"
                        ? "success"
                        : row.status === "archived"
                          ? "neutral"
                          : "warning"
                    }
                    showIcon={false}
                  />
                  {row.status !== "published" ? (
                    <Button
                      type="button"
                      size="sm"
                      variant="secondary"
                      onClick={() => {
                        void (async () => {
                          const result = await publishFormTemplate(row.id);
                          if (!result.ok) {
                            toast.error("Publish failed", {
                              description: result.error,
                            });
                            return;
                          }
                          toast.success("Template published");
                          void load();
                        })();
                      }}
                    >
                      Publish
                    </Button>
                  ) : null}
                </div>
              </CardHeader>
              {row.description ? (
                <CardContent className="pt-0 text-sm text-foreground-secondary">
                  {row.description}
                </CardContent>
              ) : null}
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}

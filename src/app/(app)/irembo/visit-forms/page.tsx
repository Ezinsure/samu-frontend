"use client";

import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import { ConfirmActionDialog } from "@/components/shared/confirm-action-dialog";
import { ErrorState } from "@/components/shared/error-state";
import { PageHeader } from "@/components/shared/page-header";
import { PermissionDenied } from "@/components/shared/permission-denied";
import { StatusBadge } from "@/components/shared/status-badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { VisitFormEditorDialog } from "@/features/form-templates/visit-form-editor-dialog";
import {
  archiveFormTemplate,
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
  const [editorOpen, setEditorOpen] = useState(false);
  const [editing, setEditing] = useState<FormTemplate | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [deactivateTarget, setDeactivateTarget] =
    useState<FormTemplate | null>(null);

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

  function openCreate() {
    setEditing(null);
    setEditorOpen(true);
  }

  function openEdit(row: FormTemplate) {
    setEditing(row);
    setEditorOpen(true);
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Visit forms"
        description="Create and edit the question tabs Territory Coordinators see when capturing visits, then publish when ready."
        actions={
          <Button type="button" size="sm" onClick={openCreate}>
            New visit form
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
            No visit templates yet. Create a draft with tabs and questions, then
            publish it when TCs should start using it.
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-3">
          {rows.map((row) => {
            const tabCount =
              row.latestVersion?.tabs?.length ??
              row.publishedVersion?.tabs?.length ??
              0;
            return (
              <Card key={row.id}>
                <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2 space-y-0 pb-2">
                  <div>
                    <CardTitle className="text-base">{row.title}</CardTitle>
                    <p className="text-xs text-foreground-muted">
                      {row.key}
                      {row.latestVersion
                        ? ` · v${row.latestVersion.version}`
                        : ""}
                      {tabCount ? ` · ${tabCount} tab(s)` : ""}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <StatusBadge
                      label={
                        row.status === "archived" ? "deactivated" : row.status
                      }
                      tone={
                        row.status === "published"
                          ? "success"
                          : row.status === "archived"
                            ? "neutral"
                            : "warning"
                      }
                      showIcon={false}
                    />
                    {row.status !== "archived" ? (
                      <Button
                        type="button"
                        size="sm"
                        variant="secondary"
                        onClick={() => openEdit(row)}
                      >
                        Edit
                      </Button>
                    ) : null}
                    {row.status !== "published" && row.status !== "archived" ? (
                      <Button
                        type="button"
                        size="sm"
                        disabled={busyId === row.id}
                        onClick={() => {
                          void (async () => {
                            setBusyId(row.id);
                            const result = await publishFormTemplate(row.id);
                            setBusyId(null);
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
                        {busyId === row.id ? "Publishing…" : "Publish"}
                      </Button>
                    ) : null}
                    {row.status !== "archived" ? (
                      <Button
                        type="button"
                        size="sm"
                        variant="secondary"
                        disabled={busyId === row.id}
                        onClick={() => setDeactivateTarget(row)}
                      >
                        Deactivate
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
            );
          })}
        </div>
      )}

      <VisitFormEditorDialog
        open={editorOpen}
        onOpenChange={setEditorOpen}
        template={editing}
        onSaved={() => void load()}
      />

      <ConfirmActionDialog
        open={Boolean(deactivateTarget)}
        onOpenChange={(open) => {
          if (!open) setDeactivateTarget(null);
        }}
        title="Deactivate visit form?"
        description={
          deactivateTarget?.status === "published"
            ? `“${deactivateTarget.title}” will stop being used for new visits until another form is published.`
            : `Deactivate the draft “${deactivateTarget?.title ?? "form"}”? It can no longer be edited or published.`
        }
        confirmLabel="Deactivate"
        destructive
        busy={Boolean(deactivateTarget && busyId === deactivateTarget.id)}
        onConfirm={async () => {
          if (!deactivateTarget) return;
          setBusyId(deactivateTarget.id);
          const result = await archiveFormTemplate(deactivateTarget.id);
          setBusyId(null);
          if (!result.ok) {
            toast.error("Could not deactivate form", {
              description: result.error,
            });
            return;
          }
          toast.success("Visit form deactivated");
          setDeactivateTarget(null);
          void load();
        }}
      />
    </div>
  );
}

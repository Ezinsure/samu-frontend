"use client";

import { useCallback, useEffect, useState } from "react";
import { format } from "date-fns";
import { toast } from "sonner";
import { ErrorState } from "@/components/shared/error-state";
import { FormField } from "@/components/shared/form-field";
import { PageHeader } from "@/components/shared/page-header";
import { StatusBadge } from "@/components/shared/status-badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import {
  listMyVisits,
  respondToMyVisit,
  type VisitListItem,
} from "@/lib/api/visits";
import {
  confirmationLabel,
  confirmationTone,
} from "@/lib/visits/presentation";

export default function AgentVisitsPage() {
  const [rows, setRows] = useState<VisitListItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [notes, setNotes] = useState<Record<string, string>>({});

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setRows(await listMyVisits());
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load visits");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  async function respond(id: string, decision: "confirmed" | "disputed") {
    setBusyId(id);
    const result = await respondToMyVisit(id, decision, notes[id]);
    setBusyId(null);
    if (!result.ok) {
      toast.error("Could not update visit", { description: result.error });
      return;
    }
    toast.success(
      decision === "confirmed" ? "Visit confirmed" : "Visit disputed",
    );
    void load();
  }

  const pending = rows.filter(
    (row) =>
      row.confirmationStatus === "pending" ||
      row.confirmationStatus === "delivery_failed",
  );

  return (
    <div className="space-y-6">
      <PageHeader
        title="My visits"
        description="Confirm or dispute field visits. You can also use the signed link from your confirmation email — no sign-in required."
      />

      {loading ? (
        <Skeleton className="h-40 w-full" />
      ) : error ? (
        <ErrorState
          title="Could not load visits"
          description={error}
          onRetry={() => void load()}
        />
      ) : (
        <>
          <Card>
            <CardHeader>
              <CardTitle className="text-base">
                Awaiting your response ({pending.length})
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              {pending.length === 0 ? (
                <p className="text-sm text-foreground-secondary">
                  No visits waiting for confirmation.
                </p>
              ) : (
                pending.map((row) => (
                  <div
                    key={row.id}
                    className="space-y-3 rounded-[var(--radius-md)] border border-border p-4"
                  >
                    <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
                      <div>
                        <p className="font-medium">{row.purpose}</p>
                        <p className="text-xs text-foreground-secondary">
                          {format(new Date(row.startedAt), "dd MMM yyyy HH:mm")} ·{" "}
                          {row.durationMinutes} min · {row.tcName}
                        </p>
                        <p className="mt-1 text-sm text-foreground-secondary">
                          {row.activities}
                        </p>
                      </div>
                      <StatusBadge
                        label={confirmationLabel(row.confirmationStatus)}
                        tone={confirmationTone(row.confirmationStatus)}
                        showIcon={false}
                      />
                    </div>
                    {row.confirmationStatus === "delivery_failed" ? (
                      <p className="text-xs text-amber-800 dark:text-amber-200">
                        The confirmation email did not go through. You can still
                        confirm or dispute here.
                      </p>
                    ) : null}
                    <FormField
                      label="Note (optional — recommended if disputing)"
                      htmlFor={`note-${row.id}`}
                    >
                      <Textarea
                        id={`note-${row.id}`}
                        rows={2}
                        maxLength={1000}
                        value={notes[row.id] ?? ""}
                        onChange={(e) =>
                          setNotes((current) => ({
                            ...current,
                            [row.id]: e.target.value,
                          }))
                        }
                        placeholder="e.g. The coordinator did not visit that day"
                      />
                    </FormField>
                    <div className="flex flex-wrap gap-2">
                      <Button
                        type="button"
                        size="sm"
                        disabled={busyId === row.id}
                        onClick={() => void respond(row.id, "confirmed")}
                      >
                        Confirm visit
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant="secondary"
                        disabled={busyId === row.id}
                        onClick={() => void respond(row.id, "disputed")}
                      >
                        Dispute visit
                      </Button>
                    </div>
                  </div>
                ))
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">Recent visits</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              {rows.length === 0 ? (
                <p className="text-sm text-foreground-secondary">
                  No visits on your record yet.
                </p>
              ) : (
                rows.map((row) => (
                  <div
                    key={row.id}
                    className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-3 last:border-0 last:pb-0"
                  >
                    <div>
                      <p className="text-sm font-medium">{row.purpose}</p>
                      <p className="text-xs text-foreground-secondary">
                        {format(new Date(row.startedAt), "dd MMM yyyy HH:mm")} ·{" "}
                        {row.tcName}
                      </p>
                    </div>
                    <StatusBadge
                      label={confirmationLabel(row.confirmationStatus)}
                      tone={confirmationTone(row.confirmationStatus)}
                      showIcon={false}
                    />
                  </div>
                ))
              )}
            </CardContent>
          </Card>
        </>
      )}
    </div>
  );
}

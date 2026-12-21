"use client";

import { useState } from "react";
import { useParams } from "next/navigation";
import { format } from "date-fns";
import { toast } from "sonner";
import { ErrorState } from "@/components/shared/error-state";
import { FormField } from "@/components/shared/form-field";
import { StatusBadge } from "@/components/shared/status-badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import {
  getVisitConfirmPreview,
  respondViaVisitConfirmLink,
} from "@/lib/api/visits";
import { useAsyncData } from "@/lib/hooks/use-async-data";
import {
  confirmationLabel,
  confirmationTone,
} from "@/lib/visits/presentation";

/**
 * Public page from the visit confirmation email.
 * Signed token — no login required. Agents can also use My visits in the portal.
 */
export default function VisitConfirmPage() {
  const params = useParams<{ token: string }>();
  const token = params.token;

  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState("");
  const [doneDecision, setDoneDecision] = useState<
    "confirmed" | "disputed" | null
  >(null);

  const state = useAsyncData(
    () => getVisitConfirmPreview(token),
    `visit-confirm:${token}`,
    { enabled: Boolean(token) },
  );

  const preview = state.data;

  async function respond(decision: "confirmed" | "disputed") {
    setBusy(true);
    const result = await respondViaVisitConfirmLink(token, {
      decision,
      note: note.trim() || undefined,
    });
    setBusy(false);
    if (!result.ok) {
      toast.error("Could not save your response", {
        description: result.error,
      });
      return;
    }
    setDoneDecision(decision);
    state.reload();
    toast.success(
      decision === "confirmed" ? "Visit confirmed" : "Visit disputed",
    );
  }

  return (
    <div className="min-h-screen bg-background">
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_top,rgba(37,99,235,0.08),transparent_55%)]"
      />
      <div className="relative mx-auto flex min-h-screen max-w-lg flex-col justify-center px-4 py-10">
        <p className="mb-6 font-[family-name:var(--font-display)] text-3xl font-semibold tracking-tight">
          SAMU
        </p>

        {state.loading ? (
          <Skeleton className="h-64 w-full" />
        ) : state.error ? (
          <ErrorState
            title="Link not available"
            description={state.error}
            onRetry={state.reload}
          />
        ) : preview ? (
          <Card>
            <CardHeader>
              <CardTitle className="text-xl">Field visit confirmation</CardTitle>
              <CardDescription>
                {preview.tcName} recorded a visit for {preview.agentName}. Confirm
                if it happened as described, or dispute if something is wrong.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-5">
              <div className="space-y-1 rounded-[var(--radius-md)] border border-border bg-surface px-4 py-3 text-sm">
                <p className="font-medium">{preview.purpose}</p>
                <p className="text-foreground-secondary">
                  {format(new Date(preview.visitedAt), "dd MMM yyyy HH:mm")} ·{" "}
                  {preview.durationMinutes} min
                </p>
                <p className="text-foreground-secondary">{preview.activities}</p>
                <div className="pt-2">
                  <StatusBadge
                    label={confirmationLabel(preview.confirmationStatus)}
                    tone={confirmationTone(preview.confirmationStatus)}
                    showIcon={false}
                  />
                </div>
              </div>

              {doneDecision || !preview.canRespond ? (
                <p className="text-sm text-foreground-secondary">
                  {doneDecision === "confirmed" ||
                  preview.confirmationStatus === "confirmed"
                    ? "Thank you — this visit is marked confirmed."
                    : doneDecision === "disputed" ||
                        preview.confirmationStatus === "disputed"
                      ? "Thank you — this visit is marked disputed. Your coordinator can follow up."
                      : "This visit is no longer awaiting a response."}
                </p>
              ) : (
                <>
                  <FormField
                    label="Note (optional — recommended if disputing)"
                    htmlFor="dispute-note"
                  >
                    <Textarea
                      id="dispute-note"
                      value={note}
                      onChange={(e) => setNote(e.target.value)}
                      rows={3}
                      maxLength={1000}
                      placeholder="e.g. The coordinator did not visit that day"
                    />
                  </FormField>
                  <div className="flex flex-wrap gap-2">
                    <Button
                      type="button"
                      disabled={busy}
                      onClick={() => void respond("confirmed")}
                    >
                      Confirm visit
                    </Button>
                    <Button
                      type="button"
                      variant="secondary"
                      disabled={busy}
                      onClick={() => void respond("disputed")}
                    >
                      Dispute visit
                    </Button>
                  </div>
                  <p className="text-xs text-foreground-muted">
                    You can also sign in to SAMU and respond under My visits.
                  </p>
                </>
              )}
            </CardContent>
          </Card>
        ) : null}
      </div>
    </div>
  );
}

"use client";

import { useState } from "react";
import Link from "next/link";
import { format } from "date-fns";
import { MapPin, MessageSquare } from "lucide-react";
import { toast } from "sonner";
import { StatusBadge } from "@/components/shared/status-badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import type { VisitDetail } from "@/lib/api";
import { resendVisitConfirmation } from "@/lib/api/visits";
import { serviceLineLabel } from "@/lib/coap/catalog";
import { useAuth } from "@/lib/auth/auth-context";
import { confirmationLabel, confirmationTone } from "@/lib/visits/presentation";

const formatDateTime = (iso: string) => format(new Date(iso), "dd MMM yyyy HH:mm");

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <p className="text-xs text-foreground-secondary">{label}</p>
      <div className="mt-1">{children}</div>
    </div>
  );
}

/** Who / when / what of the visit. */
export function VisitSummaryCard({ detail }: { detail: VisitDetail }) {
  return (
    <Card className="lg:col-span-2">
      <CardHeader>
        <CardTitle>Visit summary</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4 text-sm">
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Agent">
            <Link
              href={`/agents/${detail.agentId}`}
              className="font-medium text-primary-700 hover:underline dark:text-primary-300"
            >
              {detail.agentName} ({detail.agentCode})
            </Link>
          </Field>
          <Field label="Coordinator">
            <p className="font-medium">{detail.tcName}</p>
          </Field>
          {detail.serviceLines?.length ? (
            <div className="sm:col-span-2">
              <Field label="COAP service covered">
                <p className="font-medium">
                  {detail.serviceLines.map(serviceLineLabel).join(", ")}
                </p>
              </Field>
            </div>
          ) : null}
          <Field label="Started">
            <p className="font-medium">{formatDateTime(detail.startedAt)}</p>
          </Field>
          <Field label="Ended">
            <p className="font-medium">{formatDateTime(detail.endedAt)}</p>
          </Field>
        </div>
        <Field label="Activities">
          <p>{detail.activities}</p>
        </Field>
        <Field label="Outcome">
          <p>{detail.outcome}</p>
        </Field>
        {detail.challenges ? (
          <Field label="Challenges">
            <p>{detail.challenges}</p>
          </Field>
        ) : null}
        {detail.supportNeeded ? (
          <Field label="Support needed">
            <p>{detail.supportNeeded}</p>
          </Field>
        ) : null}
        {detail.deviceInfo ? (
          <Field label="Device">
            <p className="break-all text-xs text-foreground-secondary">
              {detail.deviceInfo}
            </p>
          </Field>
        ) : null}
      </CardContent>
    </Card>
  );
}

/** Server-computed distance vs the agent's registered location. */
export function VisitGpsCard({ detail }: { detail: VisitDetail }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <MapPin className="h-4 w-4 text-primary-600" />
          GPS validation
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-3 text-sm">
        <Field label="Visit location">
          <p className="font-mono">
            {detail.location.lat}, {detail.location.lng}
          </p>
          <p className="text-xs text-foreground-secondary">
            Accuracy ±{detail.location.accuracyMeters ?? "—"}m
          </p>
        </Field>
        <Field label="Registered agent location">
          <p className="font-mono">
            {detail.agent.registeredLocation.lat},{" "}
            {detail.agent.registeredLocation.lng}
          </p>
        </Field>
        <Field label="Distance">
          <p className="text-xl font-semibold tabular-nums">
            {detail.distanceFromRegisteredMeters}m
          </p>
          <p className="text-xs text-foreground-secondary">
            Threshold {detail.gpsThresholdMeters}m
          </p>
        </Field>
        {detail.flaggedReason ? (
          <p className="rounded-[var(--radius-md)] border border-warning/40 bg-warning/10 px-3 py-2 text-xs">
            {detail.flaggedReason}
          </p>
        ) : null}
      </CardContent>
    </Card>
  );
}

export function VisitSmsCard({
  detail,
  onUpdated,
}: {
  detail: VisitDetail;
  onUpdated?: () => void;
}) {
  const { user } = useAuth();
  const [busy, setBusy] = useState(false);
  const canResend =
    user?.role === "ADMIN" ||
    user?.role === "OPERATIONS_MANAGER" ||
    user?.role === "TERRITORY_COORDINATOR";
  const awaiting =
    detail.confirmationStatus === "pending" ||
    detail.confirmationStatus === "delivery_failed";

  async function resend() {
    setBusy(true);
    const result = await resendVisitConfirmation(detail.id);
    setBusy(false);
    if (!result.ok) {
      toast.error("Could not resend email", { description: result.error });
      return;
    }
    const messages = {
      sent: "Confirmation email sent",
      logged: "Email logged (provider not configured)",
      no_email: "Agent has no email on file",
      failed: "Email provider failed — status marked Email failed",
    } as const;
    toast.success(messages[result.data.outcome]);
    onUpdated?.();
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <MessageSquare className="h-4 w-4 text-primary-600" />
          Agent confirmation
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-3 text-sm">
        <StatusBadge
          label={confirmationLabel(detail.confirmationStatus)}
          tone={confirmationTone(detail.confirmationStatus)}
        />
        <p className="text-xs text-foreground-secondary">
          The agent gets a signed email link to confirm or dispute without
          signing in. They can also respond in the agent portal. Status updates
          here once they answer.
        </p>
        {detail.confirmationStatus === "delivery_failed" ? (
          <p className="rounded-[var(--radius-md)] border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-950 dark:border-amber-900/60 dark:bg-amber-950/40 dark:text-amber-100">
            The confirmation email could not be delivered. Add or fix the agent
            email, then resend — or ask them to respond in My visits.
          </p>
        ) : null}
        {canResend && awaiting ? (
          <Button
            type="button"
            size="sm"
            variant="secondary"
            disabled={busy}
            onClick={() => void resend()}
          >
            {busy ? "Sending…" : "Resend confirmation email"}
          </Button>
        ) : null}
      </CardContent>
    </Card>
  );
}

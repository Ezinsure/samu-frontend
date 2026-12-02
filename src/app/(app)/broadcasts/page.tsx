"use client";

import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import { PageHeader } from "@/components/shared/page-header";
import { PermissionDenied } from "@/components/shared/permission-denied";
import { StatusBadge } from "@/components/shared/status-badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import {
  canManageBroadcasts,
  createBroadcast,
  listBroadcasts,
  previewBroadcast,
  type BroadcastCampaign,
  type BroadcastPreview,
} from "@/lib/api/broadcasts";
import { useAuth } from "@/lib/auth/auth-context";

function currentMonth(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
}

export default function BroadcastsPage() {
  const { user } = useAuth();
  const canManage = canManageBroadcasts(user);
  const [month, setMonth] = useState(currentMonth);
  const [subject, setSubject] = useState("");
  const [campaigns, setCampaigns] = useState<BroadcastCampaign[]>([]);
  const [preview, setPreview] = useState<BroadcastPreview | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const page = await listBroadcasts({ page: 1, pageSize: 20 });
      setCampaigns(page.data);
    } catch (err) {
      toast.error("Could not load campaigns", {
        description: err instanceof Error ? err.message : undefined,
      });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (canManage) void load();
  }, [canManage, load]);

  if (user && !canManage) return <PermissionDenied />;

  async function onPreview() {
    setBusy(true);
    try {
      const data = await previewBroadcast({
        month,
        subject: subject.trim() || undefined,
      });
      setPreview(data);
    } catch (err) {
      toast.error("Preview failed", {
        description: err instanceof Error ? err.message : undefined,
      });
    } finally {
      setBusy(false);
    }
  }

  async function onSend() {
    const confirmed = window.confirm(
      `Queue personalized performance emails for all active COAs for ${month}? Messages are sent through the outbox in batches.`,
    );
    if (!confirmed) return;
    setBusy(true);
    const result = await createBroadcast({
      month,
      subject: subject.trim() || undefined,
      sendNow: true,
    });
    setBusy(false);
    if (!result.ok) {
      toast.error("Could not create campaign", { description: result.error });
      return;
    }
    toast.success(
      `Campaign queued for ${result.data.totalRecipients} COA${result.data.totalRecipients === 1 ? "" : "s"}`,
    );
    setPreview(null);
    void load();
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Broadcasts"
        description="Send personalized monthly COA performance emails through a queued outbox (no request-time fan-out)."
      />

      <Card>
        <CardHeader>
          <CardTitle className="text-base">
            COA collective performance email
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex flex-wrap gap-3">
            <div className="space-y-1.5">
              <label className="text-sm text-foreground-secondary" htmlFor="month">
                Month
              </label>
              <Input
                id="month"
                type="month"
                className="w-44"
                value={month}
                onChange={(e) => setMonth(e.target.value)}
              />
            </div>
            <div className="min-w-[16rem] flex-1 space-y-1.5">
              <label className="text-sm text-foreground-secondary" htmlFor="subject">
                Subject (optional)
              </label>
              <Input
                id="subject"
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                placeholder={`Your SAMU performance for ${month}`}
              />
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              variant="secondary"
              disabled={busy}
              onClick={() => void onPreview()}
            >
              Preview one COA
            </Button>
            <Button type="button" disabled={busy} onClick={() => void onSend()}>
              {busy ? "Working…" : "Send to all active COAs"}
            </Button>
          </div>

          {preview ? (
            <div className="space-y-3 rounded-md border border-border p-4">
              <div>
                <p className="text-sm font-medium">
                  Preview · {preview.coa.name} ({preview.coa.email})
                </p>
                <p className="text-xs text-muted-foreground">{preview.subject}</p>
                <p className="mt-1 text-xs text-muted-foreground">
                  {preview.snapshot.overallPercent}% overall ·{" "}
                  {preview.snapshot.metricsMet}/{preview.snapshot.metricsTotal}{" "}
                  targets met
                </p>
              </div>
              <pre className="max-h-64 overflow-auto whitespace-pre-wrap rounded-md bg-muted/40 p-3 text-xs">
                {preview.text}
              </pre>
            </div>
          ) : null}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Recent campaigns</CardTitle>
        </CardHeader>
        <CardContent className="space-y-2">
          {loading ? (
            <>
              <Skeleton className="h-16 w-full" />
              <Skeleton className="h-16 w-full" />
            </>
          ) : campaigns.length === 0 ? (
            <p className="text-sm text-muted-foreground">No campaigns yet.</p>
          ) : (
            campaigns.map((campaign) => (
              <div
                key={campaign.id}
                className="flex flex-wrap items-start justify-between gap-2 rounded-md border border-border px-3 py-2 text-sm"
              >
                <div>
                  <p className="font-medium">{campaign.subject}</p>
                  <p className="text-xs text-muted-foreground">
                    {campaign.month} · {campaign.totalRecipients} recipients ·
                    sent {campaign.sentCount} · failed {campaign.failedCount} ·
                    skipped {campaign.skippedCount}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {new Date(campaign.createdAt).toLocaleString()} ·{" "}
                    {campaign.createdBy.name}
                  </p>
                </div>
                <StatusBadge
                  label={campaign.status}
                  tone={
                    campaign.status === "completed"
                      ? "success"
                      : campaign.status === "failed"
                        ? "danger"
                        : campaign.status === "processing" ||
                            campaign.status === "queued"
                          ? "info"
                          : "neutral"
                  }
                />
              </div>
            ))
          )}
        </CardContent>
      </Card>
    </div>
  );
}

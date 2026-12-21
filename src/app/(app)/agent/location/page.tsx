"use client";

import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import {
  CascadingGeoFields,
  type CascadingGeoValue,
} from "@/components/shared/cascading-geo-fields";
import { ErrorState } from "@/components/shared/error-state";
import { FormField } from "@/components/shared/form-field";
import { PageHeader } from "@/components/shared/page-header";
import { PermissionDenied } from "@/components/shared/permission-denied";
import { StatusBadge } from "@/components/shared/status-badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import {
  cancelLocationMove,
  createLocationMove,
  getMyLocation,
  type MyLocationPayload,
} from "@/lib/api/location-moves";
import { useAuth } from "@/lib/auth/auth-context";

const emptyGeo: CascadingGeoValue = {
  province: "",
  district: "",
  sector: "",
  cell: "",
  village: "",
};

export default function AgentLocationPage() {
  const { user } = useAuth();
  const [data, setData] = useState<MyLocationPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [geo, setGeo] = useState<CascadingGeoValue>(emptyGeo);
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const payload = await getMyLocation();
      setData(payload);
      setGeo({
        province: payload.current.province,
        district: payload.current.district,
        sector: payload.current.sector,
        cell: payload.current.cell,
        village: payload.current.village ?? "",
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load location");
      setData(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (user?.role === "AGENT") void load();
  }, [user?.role, load]);

  if (user && user.role !== "AGENT") return <PermissionDenied />;

  async function onSubmit() {
    if (!geo.province || !geo.district || !geo.sector || !geo.cell) {
      toast.error("Select the full destination location");
      return;
    }
    setBusy(true);
    const result = await createLocationMove({
      reason: reason.trim() || undefined,
      to: {
        province: geo.province,
        district: geo.district,
        sector: geo.sector,
        cell: geo.cell,
        village: geo.village || undefined,
      },
    });
    setBusy(false);
    if (!result.ok) {
      toast.error("Could not submit request", { description: result.error });
      return;
    }
    toast.success("Move request submitted — awaiting approval");
    setReason("");
    void load();
  }

  async function onCancel(id: string) {
    setBusy(true);
    const result = await cancelLocationMove(id);
    setBusy(false);
    if (!result.ok) {
      toast.error("Could not cancel", { description: result.error });
      return;
    }
    toast.success("Request cancelled");
    void load();
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Work location"
        description="Request a district or cell move. Changes apply only after Admin or the destination Territory Coordinator approves."
      />

      {loading ? (
        <Skeleton className="h-40 w-full" />
      ) : error ? (
        <ErrorState
          title="Could not load location"
          description={error}
          onRetry={() => void load()}
        />
      ) : !data ? null : (
        <>
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Current location</CardTitle>
            </CardHeader>
            <CardContent className="text-sm text-foreground-secondary">
              <p className="font-medium text-foreground">
                {data.name} ({data.code})
              </p>
              <p className="mt-1">
                {[
                  data.current.province,
                  data.current.district,
                  data.current.sector,
                  data.current.cell,
                  data.current.village,
                ]
                  .filter(Boolean)
                  .join(" · ")}
              </p>
            </CardContent>
          </Card>

          {data.pendingRequest ? (
            <Card>
              <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2 space-y-0">
                <CardTitle className="text-base">Pending request</CardTitle>
                <StatusBadge
                  label={data.pendingRequest.status}
                  tone="warning"
                  showIcon={false}
                />
              </CardHeader>
              <CardContent className="space-y-3 text-sm">
                <p>
                  To:{" "}
                  {[
                    data.pendingRequest.to.province,
                    data.pendingRequest.to.district,
                    data.pendingRequest.to.sector,
                    data.pendingRequest.to.cell,
                  ].join(" · ")}
                </p>
                {data.pendingRequest.reason ? (
                  <p className="text-foreground-secondary">
                    Reason: {data.pendingRequest.reason}
                  </p>
                ) : null}
                <Button
                  type="button"
                  size="sm"
                  variant="secondary"
                  disabled={busy}
                  onClick={() => void onCancel(data.pendingRequest!.id)}
                >
                  Cancel request
                </Button>
              </CardContent>
            </Card>
          ) : (
            <Card>
              <CardHeader>
                <CardTitle className="text-base">Request a move</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <CascadingGeoFields
                  value={geo}
                  onChange={setGeo}
                  depth="village"
                  required
                />
                <FormField label="Reason (optional)" htmlFor="move-reason">
                  <Textarea
                    id="move-reason"
                    value={reason}
                    onChange={(e) => setReason(e.target.value)}
                    rows={3}
                    placeholder="Why are you moving?"
                  />
                </FormField>
                <Button
                  type="button"
                  disabled={busy}
                  onClick={() => void onSubmit()}
                >
                  {busy ? "Submitting…" : "Submit for approval"}
                </Button>
              </CardContent>
            </Card>
          )}
        </>
      )}
    </div>
  );
}

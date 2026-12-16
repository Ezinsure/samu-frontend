"use client";

import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import { ErrorState } from "@/components/shared/error-state";
import { FormField } from "@/components/shared/form-field";
import { PageHeader } from "@/components/shared/page-header";
import { PermissionDenied } from "@/components/shared/permission-denied";
import { StatusBadge } from "@/components/shared/status-badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import {
  downloadMovementReportCsv,
  getMovementReport,
  type LocationChangeStatus,
  type LocationMoveRequest,
} from "@/lib/api/location-moves";
import { useAuth } from "@/lib/auth/auth-context";

export default function IremboMovementsPage() {
  const { user } = useAuth();
  const canView =
    user?.role === "IREMBO_PARTNER" ||
    user?.role === "ADMIN" ||
    user?.role === "OPERATIONS_MANAGER" ||
    user?.role === "MD_VIEWER";

  const [rows, setRows] = useState<LocationMoveRequest[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [district, setDistrict] = useState("");
  const [status, setStatus] = useState<LocationChangeStatus | "">("approved");

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const report = await getMovementReport({
        status: status || undefined,
        from: from || undefined,
        to: to || undefined,
        district: district.trim() || undefined,
      });
      setRows(report.movements);
      setTotal(report.total);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load report");
    } finally {
      setLoading(false);
    }
  }, [status, from, to, district]);

  useEffect(() => {
    if (canView) void load();
  }, [canView, load]);

  if (user && !canView) return <PermissionDenied />;

  async function onExport() {
    try {
      await downloadMovementReportCsv({
        status: status || undefined,
        from: from || undefined,
        to: to || undefined,
        district: district.trim() || undefined,
      });
      toast.success("CSV downloaded");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Export failed");
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Agent movements"
        description="Approved (and other) work-location changes across the network."
        actions={
          <Button type="button" size="sm" variant="secondary" onClick={() => void onExport()}>
            Export CSV
          </Button>
        }
      />

      <Card>
        <CardContent className="grid gap-3 py-4 sm:grid-cols-2 lg:grid-cols-4">
          <FormField label="From date" htmlFor="mov-from">
            <Input
              id="mov-from"
              type="date"
              value={from}
              onChange={(e) => setFrom(e.target.value)}
            />
          </FormField>
          <FormField label="To date" htmlFor="mov-to">
            <Input
              id="mov-to"
              type="date"
              value={to}
              onChange={(e) => setTo(e.target.value)}
            />
          </FormField>
          <FormField label="District" htmlFor="mov-district">
            <Input
              id="mov-district"
              value={district}
              onChange={(e) => setDistrict(e.target.value)}
              placeholder="Any"
            />
          </FormField>
          <FormField label="Status" htmlFor="mov-status">
            <select
              id="mov-status"
              className="flex h-10 w-full rounded-[var(--radius-md)] border border-border bg-background px-3 text-sm"
              value={status}
              onChange={(e) =>
                setStatus(e.target.value as LocationChangeStatus | "")
              }
            >
              <option value="approved">Approved</option>
              <option value="rejected">Rejected</option>
              <option value="pending">Pending</option>
              <option value="cancelled">Cancelled</option>
              <option value="">All</option>
            </select>
          </FormField>
          <div className="sm:col-span-2 lg:col-span-4">
            <Button type="button" size="sm" onClick={() => void load()}>
              Apply filters
            </Button>
          </div>
        </CardContent>
      </Card>

      <p className="text-sm text-foreground-muted">{total} movement(s)</p>

      {loading ? (
        <Skeleton className="h-40 w-full" />
      ) : error ? (
        <ErrorState
          title="Could not load movements"
          description={error}
          onRetry={() => void load()}
        />
      ) : rows.length === 0 ? (
        <Card>
          <CardContent className="py-8 text-sm text-foreground-secondary">
            No movements match these filters.
          </CardContent>
        </Card>
      ) : (
        <div className="overflow-x-auto rounded-[var(--radius-md)] border border-border">
          <table className="w-full min-w-[720px] text-left text-sm">
            <thead>
              <tr className="border-b border-border bg-muted/40 text-foreground-muted">
                <th className="px-3 py-2 font-medium">Agent</th>
                <th className="px-3 py-2 font-medium">From</th>
                <th className="px-3 py-2 font-medium">To</th>
                <th className="px-3 py-2 font-medium">Status</th>
                <th className="px-3 py-2 font-medium">Decided</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.id} className="border-b border-border last:border-0">
                  <td className="px-3 py-2">
                    <div className="font-medium">{row.agentName}</div>
                    <div className="text-xs text-foreground-muted">
                      {row.agentCode}
                    </div>
                  </td>
                  <td className="px-3 py-2 text-foreground-secondary">
                    {row.from.district}
                    <div className="text-xs">{row.from.sector}</div>
                  </td>
                  <td className="px-3 py-2 text-foreground-secondary">
                    {row.to.district}
                    <div className="text-xs">{row.to.sector}</div>
                  </td>
                  <td className="px-3 py-2">
                    <StatusBadge
                      label={row.status}
                      tone={
                        row.status === "approved"
                          ? "success"
                          : row.status === "pending"
                            ? "warning"
                            : "neutral"
                      }
                      showIcon={false}
                    />
                  </td>
                  <td className="px-3 py-2 text-foreground-muted">
                    {row.decidedAt
                      ? new Date(row.decidedAt).toLocaleDateString()
                      : "—"}
                    {row.decidedByName ? (
                      <div className="text-xs">{row.decidedByName}</div>
                    ) : null}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

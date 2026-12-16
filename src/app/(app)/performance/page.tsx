"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { DocumentViewer } from "@/components/shared/document-viewer";
import { ErrorState } from "@/components/shared/error-state";
import { PageHeader } from "@/components/shared/page-header";
import { PermissionDenied } from "@/components/shared/permission-denied";
import { ConfirmActionDialog } from "@/components/shared/confirm-action-dialog";
import { StatusBadge } from "@/components/shared/status-badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { CompleteBkClientDialog } from "@/features/coa-performance/complete-bk-client-dialog";
import { EnrichLegacyEvidenceDialog } from "@/features/coa-performance/enrich-legacy-evidence-dialog";
import { LogClientsDialog } from "@/features/coa-performance/log-clients-dialog";
import { LogFilesDialog } from "@/features/coa-performance/log-files-dialog";
import { LogVariantChooser } from "@/features/coa-performance/log-variant-chooser";
import { LogVariantFormDialog } from "@/features/coa-performance/log-variant-form-dialog";
import { iconForMetricKey } from "@/features/coa-performance/metric-icons";
import { useAuth } from "@/lib/auth/auth-context";
import {
  evidenceTypeLabel,
  type CoaMetric,
  type CoaMetricVariant,
} from "@/lib/api/coa-metrics";
import { cn } from "@/lib/utils";
import {
  deleteCoaClient,
  deleteCoaEntry,
  deleteCoaEvidenceFile,
  getCoaClientDocUrl,
  getCoaEvidenceFileUrl,
  getCoaGpsPhotoUrl,
  getMyCoaProgress,
  listCoaEntries,
  listCoaIremboRecruits,
  type CoaEvidenceClient,
  type CoaIremboRecruit,
  type CoaPerformanceEntry,
  type CoaProgressRow,
} from "@/lib/api/coa-performance";

type PendingDelete =
  | { kind: "entry"; id: string; label: string }
  | { kind: "client"; id: string; label: string }
  | { kind: "file"; id: string; label: string };

type ClientDocView = {
  storageKey: string;
  originalName: string;
};

function clientDocEntries(
  data: Record<string, unknown> | undefined,
): Array<{ fieldKey: string; label: string; storageKey: string; originalName: string }> {
  if (!data) return [];
  const labels: Record<string, string> = {
    nationalIdDocument: "National ID",
    clientSignedAgreement: "Agreement",
  };
  const out: Array<{
    fieldKey: string;
    label: string;
    storageKey: string;
    originalName: string;
  }> = [];
  for (const [fieldKey, label] of Object.entries(labels)) {
    const meta = data[fieldKey];
    const storageKey =
      typeof meta === "string"
        ? meta.trim()
        : meta &&
            typeof meta === "object" &&
            "storageKey" in meta &&
            typeof (meta as { storageKey: unknown }).storageKey === "string"
          ? String((meta as { storageKey: string }).storageKey).trim()
          : "";
    if (!storageKey) continue;
    const originalName =
      meta &&
      typeof meta === "object" &&
      "originalName" in meta &&
      typeof (meta as { originalName: unknown }).originalName === "string"
        ? String((meta as { originalName: string }).originalName)
        : label;
    out.push({ fieldKey, label, storageKey, originalName });
  }
  return out;
}

function currentMonth(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
}

function shiftMonth(ym: string, delta: number): string {
  const [yRaw, mRaw] = ym.split("-");
  const y = Number(yRaw);
  const m = Number(mRaw);
  const d = new Date(Date.UTC(y, m - 1 + delta, 1));
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
}

function formatMonthLabel(ym: string): string {
  const [yRaw, mRaw] = ym.split("-");
  const d = new Date(Date.UTC(Number(yRaw), Number(mRaw) - 1, 1));
  return d.toLocaleString(undefined, {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });
}

export default function CoaPerformanceLogPage() {
  const { user } = useAuth();
  const router = useRouter();
  const canUse =
    user?.role === "COMMUNITY_OPPORTUNITY_ASSOCIATE" ||
    user?.role === "ADMIN" ||
    user?.role === "OPERATIONS_MANAGER";
  const officeMode =
    user?.role === "ADMIN" || user?.role === "OPERATIONS_MANAGER";

  const [tab, setTab] = useState("overview");
  const [month, setMonth] = useState(currentMonth);
  const [evidenceFrom, setEvidenceFrom] = useState(currentMonth);
  const [evidenceTo, setEvidenceTo] = useState(currentMonth);
  const [metricKey, setMetricKey] = useState("all");

  const [rows, setRows] = useState<CoaProgressRow[]>([]);
  const [entries, setEntries] = useState<CoaPerformanceEntry[]>([]);
  const [loadingOverview, setLoadingOverview] = useState(true);
  const [loadingEvidence, setLoadingEvidence] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [clientMetric, setClientMetric] = useState<CoaMetric | null>(null);
  const [clientVariant, setClientVariant] = useState<CoaMetricVariant | null>(
    null,
  );
  const [chooserMetric, setChooserMetric] = useState<CoaMetric | null>(null);
  const [broadbandMetric, setBroadbandMetric] = useState<CoaMetric | null>(
    null,
  );
  const [broadbandVariant, setBroadbandVariant] =
    useState<CoaMetricVariant | null>(null);
  const [fileMetric, setFileMetric] = useState<CoaMetric | null>(null);
  const [viewingFileId, setViewingFileId] = useState<string | null>(null);
  const [enrichEntry, setEnrichEntry] = useState<CoaPerformanceEntry | null>(
    null,
  );
  const [viewingGpsClientId, setViewingGpsClientId] = useState<string | null>(
    null,
  );
  const [viewingClientDoc, setViewingClientDoc] =
    useState<ClientDocView | null>(null);
  const [completingClient, setCompletingClient] =
    useState<CoaEvidenceClient | null>(null);
  const [iremboRecruits, setIremboRecruits] = useState<CoaIremboRecruit[]>([]);
  const [pendingDelete, setPendingDelete] = useState<PendingDelete | null>(
    null,
  );
  const [deleting, setDeleting] = useState(false);

  const loadOverview = useCallback(async () => {
    setLoadingOverview(true);
    setError(null);
    try {
      const progress = await getMyCoaProgress(month);
      setRows(progress.rows);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not load performance",
      );
    } finally {
      setLoadingOverview(false);
    }
  }, [month]);

  const loadEvidence = useCallback(async () => {
    setLoadingEvidence(true);
    setError(null);
    try {
      const includeIrembo =
        metricKey === "all" || metricKey === "irembo_agents_applied";
      const includeEntries = metricKey !== "irembo_agents_applied";
      const [entryList, recruits] = await Promise.all([
        includeEntries
          ? listCoaEntries({
              monthFrom: evidenceFrom,
              monthTo: evidenceTo,
              metricKey: metricKey === "all" ? undefined : metricKey,
            })
          : Promise.resolve([] as CoaPerformanceEntry[]),
        includeIrembo
          ? listCoaIremboRecruits({
              monthFrom: evidenceFrom,
              monthTo: evidenceTo,
            })
          : Promise.resolve([] as CoaIremboRecruit[]),
      ]);
      setEntries(entryList);
      setIremboRecruits(recruits);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not load evidence",
      );
    } finally {
      setLoadingEvidence(false);
    }
  }, [evidenceFrom, evidenceTo, metricKey]);

  useEffect(() => {
    if (canUse) void loadOverview();
  }, [canUse, loadOverview]);

  useEffect(() => {
    if (canUse && tab === "evidence") void loadEvidence();
  }, [canUse, tab, loadEvidence]);

  const serviceOptions = useMemo(
    () =>
      rows.map((row) => ({
        key: row.metric.key,
        label: row.metric.label,
      })),
    [rows],
  );

  const groupedEvidence = useMemo(() => {
    const map = new Map<
      string,
      { label: string; key: string; entries: CoaPerformanceEntry[] }
    >();
    for (const entry of entries) {
      const key = entry.metricKey ?? entry.metricId;
      const label = entry.metricLabel ?? entry.metricKey ?? "Service line";
      const bucket = map.get(key) ?? { label, key, entries: [] };
      bucket.entries.push(entry);
      map.set(key, bucket);
    }
    return [...map.values()];
  }, [entries]);

  if (!canUse) {
    return (
      <PermissionDenied
        action={
          <Button asChild>
            <Link href="/dashboard">Back to dashboard</Link>
          </Button>
        }
      />
    );
  }

  function openLog(metric: CoaMetric) {
    if (metric.evidenceType === "auto_irembo") return;
    if (metric.evidenceType === "file_upload") {
      setFileMetric(metric);
      return;
    }
    const variants = metric.variants ?? [];
    if (variants.length > 1) {
      setChooserMetric(metric);
      return;
    }
    if (variants.length === 1 && variants[0]) {
      openVariant(metric, variants[0]);
      return;
    }
    setClientVariant(null);
    setClientMetric(metric);
  }

  function openVariant(metric: CoaMetric, variant: CoaMetricVariant) {
    // Internet variants (SIM / Router) use the schema-driven form (files, GPS, stock).
    if (variant.fieldSchema?.length) {
      setBroadbandMetric(metric);
      setBroadbandVariant(variant);
      return;
    }
    setClientMetric(metric);
    setClientVariant(variant);
  }

  function clientSummary(client: CoaEvidenceClient): string {
    const bits = [client.fullName];
    if (client.variantKey && client.variantKey !== "sim") {
      bits.push(client.variantKey.toUpperCase());
    }
    if (client.phone) bits.push(`Client ${client.phone}`);
    const data = client.data ?? {};
    if (
      typeof data.fourGServiceNumber === "string" &&
      data.fourGServiceNumber
    ) {
      bits.push(`4G ${data.fourGServiceNumber}`);
    }
    if (client.nidNumber) bits.push(`NID ${client.nidNumber}`);
    if (client.accountRef) bits.push(`Acc ${client.accountRef}`);
    if (client.simNumber) bits.push(`Serial ${client.simNumber}`);
    const docs = clientDocEntries(data);
    if (docs.length) bits.push(`${docs.length} doc${docs.length > 1 ? "s" : ""}`);
    if (typeof data.routerSerial === "string" && data.routerSerial) {
      bits.push(`Router ${data.routerSerial}`);
    }
    if (typeof data.speed === "string" && data.speed) {
      bits.push(data.speed);
    }
    if (typeof data.district === "string" && data.district) {
      bits.push(data.district);
    }
    if (client.gpsLat != null && client.gpsLng != null) {
      bits.push(`${client.gpsLat.toFixed(4)}, ${client.gpsLng.toFixed(4)}`);
    }
    return bits.join(" · ");
  }

  function refreshAfterComplete() {
    void loadOverview();
    void loadEvidence();
  }

  function applyEvidencePreset(kind: "this" | "last" | "last3") {
    const now = currentMonth();
    if (kind === "this") {
      setEvidenceFrom(now);
      setEvidenceTo(now);
      return;
    }
    if (kind === "last") {
      const prev = shiftMonth(now, -1);
      setEvidenceFrom(prev);
      setEvidenceTo(prev);
      return;
    }
    setEvidenceFrom(shiftMonth(now, -2));
    setEvidenceTo(now);
  }

  async function confirmPendingDelete() {
    if (!pendingDelete) return;
    setDeleting(true);
    const result =
      pendingDelete.kind === "entry"
        ? await deleteCoaEntry(pendingDelete.id)
        : pendingDelete.kind === "client"
          ? await deleteCoaClient(pendingDelete.id)
          : await deleteCoaEvidenceFile(pendingDelete.id);
    setDeleting(false);
    if (!result.ok) {
      toast.error(result.error);
      return;
    }
    toast.success(
      pendingDelete.kind === "entry"
        ? "Entry deleted"
        : pendingDelete.kind === "client"
          ? "Client removed"
          : "File removed",
    );
    setPendingDelete(null);
    void loadEvidence();
    void loadOverview();
  }

  function onSavedLog() {
    void loadOverview();
    if (tab === "evidence") void loadEvidence();
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title={officeMode ? "Office performance log" : "My performance"}
        description={
          officeMode
            ? "Log walk-in clients at the office. You are not scored against COA monthly targets — use Collective targets for network imihigo."
            : "Track monthly imihigo targets, then review clients and files you have already logged by service line and period."
        }
      />

      <Tabs
        value={tab}
        onValueChange={(next) => {
          setTab(next);
          if (next === "evidence") {
            setEvidenceFrom(month);
            setEvidenceTo(month);
          }
        }}
      >
        <TabsList className="flex h-auto w-full flex-wrap justify-start gap-1 sm:w-auto">
          <TabsTrigger value="overview">Overview</TabsTrigger>
          <TabsTrigger value="evidence">Logged evidence</TabsTrigger>
        </TabsList>

        <TabsContent value="overview" className="space-y-4">
          <Card>
            <CardContent className="flex flex-wrap items-end gap-3 pt-6">
              <div className="space-y-1.5">
                <label
                  className="text-sm text-foreground-secondary"
                  htmlFor="overview-month"
                >
                  Month
                </label>
                <Input
                  id="overview-month"
                  type="month"
                  className="w-44"
                  value={month}
                  onChange={(e) => setMonth(e.target.value)}
                />
              </div>
              <div className="flex flex-wrap gap-2">
                <Button
                  type="button"
                  size="sm"
                  variant="secondary"
                  onClick={() => setMonth(currentMonth())}
                >
                  This month
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="secondary"
                  onClick={() => setMonth(shiftMonth(currentMonth(), -1))}
                >
                  Last month
                </Button>
              </div>
              <p className="w-full text-xs text-foreground-muted sm:ml-auto sm:w-auto">
                {officeMode
                  ? `Logging for ${formatMonthLabel(month)} (no personal targets)`
                  : `Showing targets for ${formatMonthLabel(month)}`}
              </p>
            </CardContent>
          </Card>

          {error && tab === "overview" ? (
            <ErrorState
              title="Could not load performance"
              description={error}
              onRetry={() => void loadOverview()}
            />
          ) : loadingOverview ? (
            <div className="grid gap-3 sm:grid-cols-2">
              {Array.from({ length: 4 }).map((_, i) => (
                <Skeleton key={i} className="h-36 w-full" />
              ))}
            </div>
          ) : rows.length === 0 ? (
            <Card>
              <CardContent className="py-10 text-center text-sm text-foreground-muted">
                No enabled imihigo metrics for this month. Ask an administrator
                to enable service lines in COA metrics.
              </CardContent>
            </Card>
          ) : (
            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
              {rows.map(
                ({
                  metric,
                  actual,
                  clients,
                  legacyFiles,
                  verified,
                  incomplete,
                  target,
                  remaining,
                  percent,
                  met,
                }) => {
                const Icon = iconForMetricKey(metric.key);
                const legacyCount = legacyFiles ?? 0;
                return (
                  <button
                    key={metric.id}
                    type="button"
                    onClick={() => {
                      if (metric.evidenceType === "auto_irembo") {
                        router.push("/invite-links");
                        return;
                      }
                      openLog(metric);
                    }}
                    className={cn(
                      "group flex flex-col gap-2 rounded-[var(--radius-lg)] border border-border bg-surface p-3 text-left shadow-[var(--samu-shadow-card)] transition-colors",
                      "hover:border-primary-600/40 hover:bg-surface-elevated focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-600",
                    )}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <span
                        className={cn(
                          "flex h-9 w-9 shrink-0 items-center justify-center rounded-[var(--radius-md)]",
                          !officeMode && met
                            ? "bg-success/15 text-success"
                            : "bg-primary-600/10 text-primary-600",
                        )}
                      >
                        <Icon className="h-4.5 w-4.5 h-4 w-4" aria-hidden />
                      </span>
                      {!officeMode ? (
                        <span className="text-[11px] font-semibold tabular-nums text-foreground-muted">
                          {percent}%
                        </span>
                      ) : null}
                    </div>
                    <div className="min-w-0 space-y-1">
                      <p className="line-clamp-2 text-sm font-semibold leading-snug text-foreground">
                        {metric.label}
                      </p>
                      <p className="text-[11px] text-foreground-muted">
                        {evidenceTypeLabel(metric.evidenceType)}
                      </p>
                    </div>
                    <div className="mt-auto space-y-1.5">
                      <p className="text-sm tabular-nums text-foreground">
                        <span className="font-semibold">{actual}</span>
                        {officeMode ? (
                          <span className="text-foreground-muted"> logged</span>
                        ) : (
                          <span className="text-foreground-muted">
                            {" "}
                            / {target}
                          </span>
                        )}
                      </p>
                      {metric.key === "ezinsure_agents_applied" ? (
                        <p className="text-[10px] tabular-nums text-foreground-muted">
                          {verified ?? 0} verified
                        </p>
                      ) : null}
                      {metric.key === "bk_accounts" &&
                      (incomplete ?? 0) > 0 ? (
                        <p className="text-[10px] tabular-nums text-warning">
                          {incomplete} incomplete
                        </p>
                      ) : null}
                      {legacyCount > 0 ? (
                        <p className="text-[10px] leading-snug text-foreground-muted">
                          {legacyCount} logged before client details
                          {(clients ?? 0) > 0 ? ` · ${clients} with clients` : ""}
                        </p>
                      ) : null}
                      {officeMode ? (
                        <div className="flex items-center justify-end text-[10px] text-foreground-muted">
                          <span className="font-medium text-primary-600 opacity-0 transition-opacity group-hover:opacity-100">
                            {metric.evidenceType === "auto_irembo"
                              ? "Invites"
                              : "Log"}
                          </span>
                        </div>
                      ) : (
                        <>
                          <div className="h-1 overflow-hidden rounded-full bg-muted">
                            <div
                              className={cn(
                                "h-full rounded-full transition-all",
                                met ? "bg-success" : "bg-primary-600",
                              )}
                              style={{ width: `${percent}%` }}
                            />
                          </div>
                          <div className="flex items-center justify-between gap-1 text-[10px] text-foreground-muted">
                            <span>
                              {remaining > 0
                                ? `${remaining} left`
                                : "Target met"}
                            </span>
                            <span className="font-medium text-primary-600 opacity-0 transition-opacity group-hover:opacity-100">
                              {metric.evidenceType === "auto_irembo"
                                ? "Invites"
                                : "Log"}
                            </span>
                          </div>
                        </>
                      )}
                    </div>
                  </button>
                );
              },
              )}
            </div>
          )}
          {!loadingOverview && rows.length > 0 ? (
            <p className="text-center text-xs text-foreground-muted sm:text-left">
              Tap a service to log evidence. Use{" "}
              <button
                type="button"
                className="font-medium text-primary-600 underline"
                onClick={() => setTab("evidence")}
              >
                Logged evidence
              </button>{" "}
              to review past clients by month and service line.
            </p>
          ) : null}
        </TabsContent>

        <TabsContent value="evidence" className="space-y-4">
          <Card>
            <CardContent className="flex flex-wrap items-end gap-3 pt-6">
              <div className="space-y-1.5">
                <label
                  className="text-sm text-foreground-secondary"
                  htmlFor="evidence-from"
                >
                  From month
                </label>
                <Input
                  id="evidence-from"
                  type="month"
                  className="w-44"
                  value={evidenceFrom}
                  onChange={(e) => setEvidenceFrom(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <label
                  className="text-sm text-foreground-secondary"
                  htmlFor="evidence-to"
                >
                  To month
                </label>
                <Input
                  id="evidence-to"
                  type="month"
                  className="w-44"
                  value={evidenceTo}
                  onChange={(e) => setEvidenceTo(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <label
                  className="text-sm text-foreground-secondary"
                  htmlFor="evidence-metric"
                >
                  Service line
                </label>
                <select
                  id="evidence-metric"
                  className="h-10 w-56 rounded-md border border-border bg-background px-3 text-sm text-foreground outline-none focus-visible:ring-2 focus-visible:ring-primary-600"
                  value={metricKey}
                  onChange={(e) => setMetricKey(e.target.value)}
                >
                  <option value="all">All service lines</option>
                  {serviceOptions.map((opt) => (
                    <option key={opt.key} value={opt.key}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>
              <div className="flex flex-wrap gap-2">
                <Button
                  type="button"
                  size="sm"
                  variant="secondary"
                  onClick={() => applyEvidencePreset("this")}
                >
                  This month
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="secondary"
                  onClick={() => applyEvidencePreset("last")}
                >
                  Last month
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="secondary"
                  onClick={() => applyEvidencePreset("last3")}
                >
                  Last 3 months
                </Button>
                <Button
                  type="button"
                  size="sm"
                  onClick={() => void loadEvidence()}
                >
                  Apply
                </Button>
              </div>
            </CardContent>
          </Card>

          {error && tab === "evidence" ? (
            <ErrorState
              title="Could not load evidence"
              description={error}
              onRetry={() => void loadEvidence()}
            />
          ) : loadingEvidence ? (
            <div className="space-y-3">
              {Array.from({ length: 3 }).map((_, i) => (
                <Skeleton key={i} className="h-28 w-full" />
              ))}
            </div>
          ) : entries.length === 0 && iremboRecruits.length === 0 ? (
            <Card>
              <CardContent className="py-10 text-center text-sm text-foreground-muted">
                No evidence logged for this period
                {metricKey !== "all" ? " and service line" : ""}.
              </CardContent>
            </Card>
          ) : (
            <div className="space-y-4">
              {iremboRecruits.length > 0 &&
              (metricKey === "all" ||
                metricKey === "irembo_agents_applied") ? (
                <Card>
                  <CardHeader className="pb-2">
                    <CardTitle className="text-base">
                      Irembo agent applications
                    </CardTitle>
                    <p className="text-xs text-foreground-muted">
                      {iremboRecruits.length} recruit
                      {iremboRecruits.length === 1 ? "" : "s"} counted
                      automatically from your invite link and network
                      registrations · read-only
                    </p>
                  </CardHeader>
                  <CardContent>
                    <ul className="space-y-2">
                      {iremboRecruits.map((recruit) => (
                        <li
                          key={recruit.id}
                          className="rounded-md border border-border p-3 text-sm"
                        >
                          <div className="flex flex-wrap items-start justify-between gap-2">
                            <div className="min-w-0 space-y-0.5">
                              <p className="font-medium">{recruit.name}</p>
                              <p className="text-xs text-foreground-muted">
                                {[
                                  recruit.phone,
                                  recruit.district,
                                  recruit.sector,
                                  new Date(recruit.createdAt).toLocaleString(),
                                ]
                                  .filter(Boolean)
                                  .join(" · ")}
                              </p>
                            </div>
                            <StatusBadge
                              label={
                                recruit.source === "invite_link"
                                  ? "Invite link"
                                  : "Logged by you"
                              }
                              tone={
                                recruit.source === "invite_link"
                                  ? "info"
                                  : "neutral"
                              }
                              showIcon={false}
                            />
                          </div>
                        </li>
                      ))}
                    </ul>
                  </CardContent>
                </Card>
              ) : null}
              {groupedEvidence.map((group) => (
                <Card key={group.key}>
                  <CardHeader className="pb-2">
                    <CardTitle className="text-base">{group.label}</CardTitle>
                    <p className="text-xs text-foreground-muted">
                      {group.entries.length} log
                      {group.entries.length === 1 ? "" : "s"} ·{" "}
                      {group.entries.reduce((n, e) => n + e.clientCount, 0)}{" "}
                      clients ·{" "}
                      {group.entries.reduce((n, e) => n + e.fileCount, 0)} files
                    </p>
                  </CardHeader>
                  <CardContent className="space-y-3">
                    {group.entries.map((entry) => (
                      <div
                        key={entry.id}
                        className="space-y-2 rounded-md border border-border p-3"
                      >
                        <div className="flex flex-wrap items-start justify-between gap-2">
                          <div>
                            <p className="text-sm font-medium">
                              {entry.month} ·{" "}
                              {new Date(entry.loggedAt).toLocaleString()}
                            </p>
                            <p className="text-xs text-foreground-muted">
                              {entry.clientCount} clients · {entry.fileCount}{" "}
                              files
                            </p>
                            {entry.notes ? (
                              <p className="mt-1 text-xs text-foreground-secondary">
                                {entry.notes}
                              </p>
                            ) : null}
                          </div>
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            onClick={() =>
                              setPendingDelete({
                                kind: "entry",
                                id: entry.id,
                                label: `${entry.metricLabel ?? entry.metricKey ?? "entry"} · ${entry.month}`,
                              })
                            }
                          >
                            Delete entry
                          </Button>
                        </div>
                        {entry.clients.length > 0 ? (
                          <ul className="space-y-1.5 border-t border-border pt-2">
                            {entry.clients.map((client) => (
                              <li
                                key={client.id}
                                className="flex flex-wrap items-center justify-between gap-2 text-sm"
                              >
                                <span className="flex min-w-0 flex-1 flex-wrap items-center gap-2">
                                  <span>{clientSummary(client)}</span>
                                  {client.completionStatus === "incomplete" ? (
                                    <StatusBadge
                                      label="Incomplete"
                                      tone="warning"
                                      showIcon={false}
                                    />
                                  ) : null}
                                </span>
                                <div className="flex flex-wrap gap-1">
                                  {client.completionStatus === "incomplete" ? (
                                    <Button
                                      type="button"
                                      size="sm"
                                      variant="secondary"
                                      onClick={() =>
                                        setCompletingClient(client)
                                      }
                                    >
                                      Add account #
                                    </Button>
                                  ) : null}
                                  {clientDocEntries(client.data).map((doc) => (
                                    <Button
                                      key={doc.fieldKey}
                                      type="button"
                                      size="sm"
                                      variant="secondary"
                                      onClick={() =>
                                        setViewingClientDoc({
                                          storageKey: doc.storageKey,
                                          originalName: doc.originalName,
                                        })
                                      }
                                    >
                                      {doc.label}
                                    </Button>
                                  ))}
                                  {client.gpsPhotoKey ? (
                                    <Button
                                      type="button"
                                      size="sm"
                                      variant="secondary"
                                      onClick={() =>
                                        setViewingGpsClientId(client.id)
                                      }
                                    >
                                      GPS photo
                                    </Button>
                                  ) : null}
                                  <Button
                                    type="button"
                                    size="sm"
                                    variant="ghost"
                                    onClick={() =>
                                      setPendingDelete({
                                        kind: "client",
                                        id: client.id,
                                        label: client.fullName,
                                      })
                                    }
                                  >
                                    Remove
                                  </Button>
                                </div>
                              </li>
                            ))}
                          </ul>
                        ) : entry.files.length > 0 &&
                          (entry.metricKey === "smartphone_installments" ||
                            entry.evidenceType === "client_rows") ? (
                          <div className="flex flex-wrap items-center gap-2 border-t border-border pt-2">
                            <p className="text-xs text-foreground-muted">
                              Sold before client details were required — counted
                              toward performance from the uploaded proof below.
                            </p>
                            {entry.metricKey === "smartphone_installments" ? (
                              <Button
                                type="button"
                                size="sm"
                                variant="secondary"
                                onClick={() => setEnrichEntry(entry)}
                              >
                                Add client details
                              </Button>
                            ) : null}
                          </div>
                        ) : null}
                        {entry.files.length > 0 ? (
                          <ul className="space-y-1.5 border-t border-border pt-2">
                            {entry.files.map((file) => (
                              <li
                                key={file.id}
                                className="flex flex-wrap items-center justify-between gap-2 text-sm"
                              >
                                <span className="truncate">
                                  {file.originalName} ·{" "}
                                  {(file.sizeBytes / 1024).toFixed(0)} KB
                                </span>
                                <div className="flex gap-1">
                                  <Button
                                    type="button"
                                    size="sm"
                                    variant="secondary"
                                    onClick={() => setViewingFileId(file.id)}
                                  >
                                    View
                                  </Button>
                                  <Button
                                    type="button"
                                    size="sm"
                                    variant="ghost"
                                    onClick={() =>
                                      setPendingDelete({
                                        kind: "file",
                                        id: file.id,
                                        label: file.originalName,
                                      })
                                    }
                                  >
                                    Remove
                                  </Button>
                                </div>
                              </li>
                            ))}
                          </ul>
                        ) : null}
                      </div>
                    ))}
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </TabsContent>
      </Tabs>

      <LogVariantChooser
        metric={chooserMetric}
        open={Boolean(chooserMetric)}
        onOpenChange={(next) => {
          if (!next) setChooserMetric(null);
        }}
        onSelect={(variant) => {
          const metric = chooserMetric;
          setChooserMetric(null);
          if (metric) openVariant(metric, variant);
        }}
      />

      <LogVariantFormDialog
        metric={broadbandMetric}
        variant={broadbandVariant}
        month={month}
        open={Boolean(broadbandMetric && broadbandVariant)}
        onOpenChange={(next) => {
          if (!next) {
            setBroadbandMetric(null);
            setBroadbandVariant(null);
          }
        }}
        onSaved={onSavedLog}
      />

      <LogClientsDialog
        metric={clientMetric}
        variant={clientVariant}
        month={month}
        open={Boolean(clientMetric)}
        onOpenChange={(open) => {
          if (!open) {
            setClientMetric(null);
            setClientVariant(null);
          }
        }}
        onSaved={onSavedLog}
      />
      <CompleteBkClientDialog
        client={completingClient}
        open={Boolean(completingClient)}
        onOpenChange={(open) => {
          if (!open) setCompletingClient(null);
        }}
        onSaved={refreshAfterComplete}
      />
      <EnrichLegacyEvidenceDialog
        entry={enrichEntry}
        holderUserId={user?.userId ?? ""}
        open={Boolean(enrichEntry)}
        onOpenChange={(open) => {
          if (!open) setEnrichEntry(null);
        }}
        onSaved={refreshAfterComplete}
      />
      <ConfirmActionDialog
        open={Boolean(pendingDelete)}
        onOpenChange={(open) => {
          if (!open && !deleting) setPendingDelete(null);
        }}
        title={
          pendingDelete?.kind === "entry"
            ? "Delete this evidence entry?"
            : pendingDelete?.kind === "client"
              ? "Remove this client?"
              : "Remove this file?"
        }
        description={
          pendingDelete
            ? `“${pendingDelete.label}” will be permanently deleted. This action cannot be undone.`
            : ""
        }
        confirmLabel="Delete permanently"
        destructive
        busy={deleting}
        onConfirm={confirmPendingDelete}
      />
      <LogFilesDialog
        metric={fileMetric}
        month={month}
        open={Boolean(fileMetric)}
        onOpenChange={(open) => {
          if (!open) setFileMetric(null);
        }}
        onSaved={onSavedLog}
      />
      <DocumentViewer
        open={Boolean(viewingFileId)}
        onOpenChange={(open) => {
          if (!open) setViewingFileId(null);
        }}
        loadSource={
          viewingFileId
            ? () => getCoaEvidenceFileUrl(viewingFileId)
            : undefined
        }
      />
      <DocumentViewer
        open={Boolean(viewingGpsClientId)}
        onOpenChange={(open) => {
          if (!open) setViewingGpsClientId(null);
        }}
        loadSource={
          viewingGpsClientId
            ? async () => {
                const data = await getCoaGpsPhotoUrl(viewingGpsClientId);
                return {
                  url: data.url,
                  originalName: "gps-location.jpg",
                  contentType: "image/jpeg",
                };
              }
            : undefined
        }
      />
      <DocumentViewer
        open={Boolean(viewingClientDoc)}
        onOpenChange={(open) => {
          if (!open) setViewingClientDoc(null);
        }}
        loadSource={
          viewingClientDoc
            ? async () => {
                const src = await getCoaClientDocUrl(
                  viewingClientDoc.storageKey,
                );
                return {
                  ...src,
                  originalName: viewingClientDoc.originalName || src.originalName,
                };
              }
            : undefined
        }
      />
    </div>
  );
}

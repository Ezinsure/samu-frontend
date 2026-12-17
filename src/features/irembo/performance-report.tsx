"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import {
  ClipboardCheck,
  Download,
  GraduationCap,
  Percent,
  Users,
} from "lucide-react";
import { toast } from "sonner";
import { ALL_VALUE, FilterSelect, toFilterOptions } from "@/components/shared/filter-select";
import { DataTable, type DataTableColumn } from "@/components/shared/data-table";
import { ErrorState } from "@/components/shared/error-state";
import { FilterBar } from "@/components/shared/filter-bar";
import { FormField } from "@/components/shared/form-field";
import { KpiCard } from "@/components/shared/kpi-card";
import { StatusBadge } from "@/components/shared/status-badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import type { AgentStatus } from "@/types";
import {
  downloadPerformanceReportCsv,
  getAgentFilterOptions,
  getPerformanceReport,
  type AgentPerformanceRow,
  type PerformanceReportSortBy,
} from "@/lib/api/agents";
import { agentStatusTone } from "@/lib/api";
import { useAsyncData } from "@/lib/hooks/use-async-data";
import { useDebouncedValue } from "@/lib/hooks/use-debounced-value";
import { lifecycleStatusLabel } from "@/lib/network-labels";
import type { SessionUser } from "@/types";

const PAGE_SIZE = 20;

const SORT_OPTIONS: Array<{ value: PerformanceReportSortBy; label: string }> = [
  { value: "name", label: "Name" },
  { value: "visits", label: "Visits" },
  { value: "confirmationRate", label: "Confirmation rate" },
  { value: "attendanceRate", label: "Attendance rate" },
  { value: "evalAverage", label: "Evaluation average" },
  { value: "clients", label: "Clients" },
];

function pct(value: number | null | undefined): string {
  return value == null ? "—" : `${value}%`;
}

/**
 * Irembo / HO agent performance dashboard: network KPIs, filters, table, CSV.
 * Visit counts honour the optional date window; training and evaluations are
 * lifetime. No GPS columns.
 */
export function IremboPerformanceReport({
  viewer,
}: {
  viewer?: SessionUser | null;
}) {
  const isTc = viewer?.role === "TERRITORY_COORDINATOR";
  const isIrembo = viewer?.role === "IREMBO_PARTNER";
  const sortOptions = isIrembo
    ? SORT_OPTIONS.filter((o) => o.value !== "clients")
    : SORT_OPTIONS;
  const [search, setSearch] = useState("");
  const [province, setProvince] = useState(ALL_VALUE);
  const [district, setDistrict] = useState(ALL_VALUE);
  const [status, setStatus] = useState("Certified");
  const [tcUserId, setTcUserId] = useState(ALL_VALUE);
  const [visitFrom, setVisitFrom] = useState("");
  const [visitTo, setVisitTo] = useState("");
  const [sortBy, setSortBy] = useState<PerformanceReportSortBy>("name");
  const [sortDir, setSortDir] = useState<"asc" | "desc">("asc");
  const [page, setPage] = useState(1);
  const [exporting, setExporting] = useState(false);

  const debouncedSearch = useDebouncedValue(search);

  const optionsState = useAsyncData(
    () => getAgentFilterOptions(),
    `perf-filters:${viewer?.userId}`,
    { enabled: Boolean(viewer) },
  );

  const query = useMemo(
    () => ({
      page,
      pageSize: PAGE_SIZE,
      search: debouncedSearch || undefined,
      province: province === ALL_VALUE ? undefined : province,
      district: district === ALL_VALUE ? undefined : district,
      status: status === ALL_VALUE ? undefined : status,
      tcUserId: isTc || tcUserId === ALL_VALUE ? undefined : tcUserId,
      visitFrom: visitFrom || undefined,
      visitTo: visitTo || undefined,
      sortBy,
      sortDir,
    }),
    [
      page,
      debouncedSearch,
      province,
      district,
      status,
      tcUserId,
      isTc,
      visitFrom,
      visitTo,
      sortBy,
      sortDir,
    ],
  );

  const reportState = useAsyncData(
    () => getPerformanceReport(query),
    `perf-report:${JSON.stringify(query)}:${viewer?.userId}`,
    { enabled: Boolean(viewer) },
  );

  function resetPageAnd(patch: () => void) {
    setPage(1);
    patch();
  }

  async function onExport() {
    setExporting(true);
    try {
      await downloadPerformanceReportCsv({ ...query, page: undefined, pageSize: undefined });
      toast.success("CSV downloaded");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Export failed");
    } finally {
      setExporting(false);
    }
  }

  const columns: DataTableColumn<AgentPerformanceRow>[] = [
    {
      id: "agent",
      header: "Agent",
      cell: (row) => (
        <div>
          <Link
            href={`/agents/${row.agentId}`}
            className="font-medium text-primary-600 hover:underline"
          >
            {row.name}
          </Link>
          <p className="text-xs text-foreground-muted">{row.code}</p>
        </div>
      ),
    },
    {
      id: "location",
      header: "Location",
      cell: (row) => (
        <div>
          <p>{row.district}</p>
          <p className="text-xs text-foreground-muted">{row.province}</p>
        </div>
      ),
    },
    ...(isTc
      ? []
      : [
          {
            id: "tc",
            header: "Coordinator",
            cell: (row: AgentPerformanceRow) => row.tcName,
          },
        ]),
    {
      id: "status",
      header: "Status",
      cell: (row) => (
        <StatusBadge
          label={lifecycleStatusLabel(row.status as AgentStatus) || row.status}
          tone={agentStatusTone(row.status as AgentStatus)}
        />
      ),
    },
    {
      id: "visits",
      header: "Visits",
      align: "right",
      cell: (row) => row.visits.total,
    },
    {
      id: "confirm",
      header: "Confirm %",
      align: "right",
      cell: (row) => pct(row.visits.confirmationRatePercent),
    },
    {
      id: "attendance",
      header: "Attendance %",
      align: "right",
      cell: (row) => pct(row.attendanceRatePercent),
    },
    {
      id: "eval",
      header: "Eval avg %",
      align: "right",
      cell: (row) => pct(row.evaluationAveragePercent),
    },
    ...(isIrembo
      ? []
      : [
          {
            id: "clients",
            header: "Clients",
            align: "right" as const,
            cell: (row: AgentPerformanceRow) => row.clientsRegistered,
          },
        ]),
  ];

  const summary = reportState.data?.summary;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-foreground-secondary">
          Visits use the date window below when set. Training attendance and
          evaluation averages are lifetime.
        </p>
        <Button
          type="button"
          size="sm"
          variant="secondary"
          disabled={exporting}
          onClick={() => void onExport()}
        >
          <Download className="h-4 w-4" />
          {exporting ? "Exporting…" : "Export CSV"}
        </Button>
      </div>

      <FilterBar
        searchValue={search}
        onSearchChange={(value) => resetPageAnd(() => setSearch(value))}
        searchPlaceholder="Search name or code…"
        filters={
          optionsState.data ? (
            <>
              <FilterSelect
                value={province}
                onChange={(value) =>
                  resetPageAnd(() => {
                    setProvince(value);
                    setDistrict(ALL_VALUE);
                  })
                }
                placeholder="Province"
                allLabel="All provinces"
                options={toFilterOptions(optionsState.data.provinces)}
              />
              <FilterSelect
                value={district}
                onChange={(value) =>
                  resetPageAnd(() => setDistrict(value))
                }
                placeholder="District"
                allLabel="All districts"
                options={toFilterOptions(optionsState.data.districts)}
                widthClass="w-[150px]"
              />
              <FilterSelect
                value={status}
                onChange={(value) => resetPageAnd(() => setStatus(value))}
                placeholder="Status"
                allLabel="All statuses"
                options={toFilterOptions(optionsState.data.statuses)}
              />
              {isTc ? null : (
                <FilterSelect
                  value={tcUserId}
                  onChange={(value) =>
                    resetPageAnd(() => setTcUserId(value))
                  }
                  placeholder="Coordinator"
                  allLabel="All coordinators"
                  options={optionsState.data.coordinators.map((c) => ({
                    value: c.id,
                    label: c.name,
                  }))}
                  widthClass="w-[180px]"
                />
              )}
              <Select
                value={sortBy}
                onValueChange={(value) =>
                  resetPageAnd(() =>
                    setSortBy(value as PerformanceReportSortBy),
                  )
                }
              >
                <SelectTrigger className="w-[180px]">
                  <SelectValue placeholder="Sort by" />
                </SelectTrigger>
                <SelectContent>
                  {sortOptions.map((option) => (
                    <SelectItem key={option.value} value={option.value}>
                      {option.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Select
                value={sortDir}
                onValueChange={(value) =>
                  resetPageAnd(() => setSortDir(value as "asc" | "desc"))
                }
              >
                <SelectTrigger className="w-[140px]">
                  <SelectValue placeholder="Order" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="asc">Ascending</SelectItem>
                  <SelectItem value="desc">Descending</SelectItem>
                </SelectContent>
              </Select>
            </>
          ) : (
            <Skeleton className="h-11 w-40" />
          )
        }
      />

      <div className="grid gap-3 sm:grid-cols-2">
        <FormField label="Visits from" htmlFor="perf-from">
          <Input
            id="perf-from"
            type="date"
            value={visitFrom}
            onChange={(e) =>
              resetPageAnd(() => setVisitFrom(e.target.value))
            }
          />
        </FormField>
        <FormField label="Visits to" htmlFor="perf-to">
          <Input
            id="perf-to"
            type="date"
            value={visitTo}
            onChange={(e) => resetPageAnd(() => setVisitTo(e.target.value))}
          />
        </FormField>
      </div>

      {reportState.error ? (
        <ErrorState
          title="Could not load performance"
          description={reportState.error}
          onRetry={reportState.reload}
        />
      ) : reportState.loading || !reportState.data || !summary ? (
        <Skeleton className="h-80 w-full" />
      ) : (
        <>
          {summary.truncated ? (
            <p className="rounded-[var(--radius-md)] border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-950 dark:border-amber-900/60 dark:bg-amber-950/40 dark:text-amber-100">
              Showing the first 5,000 matching agents. Narrow filters for a
              complete export.
            </p>
          ) : null}

          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <KpiCard
              title="Agents in view"
              value={summary.agentCount}
              context={`${summary.certifiedCount} certified`}
              icon={Users}
            />
            <KpiCard
              title="Visits"
              value={summary.totalVisits}
              context={`Confirm avg ${pct(summary.averageConfirmationRatePercent)}`}
              icon={ClipboardCheck}
            />
            <KpiCard
              title="Attendance avg"
              value={pct(summary.averageAttendanceRatePercent)}
              context="Closed sessions only"
              icon={GraduationCap}
            />
            <KpiCard
              title="Evaluation avg"
              value={pct(summary.averageEvaluationPercent)}
              context={
                isIrembo
                  ? "Lifetime evaluation average"
                  : `${summary.totalClients} clients registered`
              }
              icon={Percent}
            />
          </div>

          <DataTable
            data={reportState.data.data}
            getRowId={(row) => row.agentId}
            columns={columns}
            page={page}
            pageSize={PAGE_SIZE}
            total={reportState.data.meta.total}
            onPageChange={setPage}
            emptyTitle="No agents match these filters"
            emptyDescription="Try widening status or clearing the visit window."
          />
        </>
      )}
    </div>
  );
}

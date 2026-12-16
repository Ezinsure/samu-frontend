"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { PackagePlus, Send } from "lucide-react";
import { ErrorState } from "@/components/shared/error-state";
import { FilterBar } from "@/components/shared/filter-bar";
import { FilterSelect } from "@/components/shared/filter-select";
import { PageHeader } from "@/components/shared/page-header";
import { PermissionDenied } from "@/components/shared/permission-denied";
import { StatSummaryCard } from "@/components/shared/stat-summary-card";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { CoapListTable } from "@/features/coap/coap-list-table";
import { AssignDialog } from "@/features/inventory/assign-dialog";
import { HoldersBrowserSheet } from "@/features/inventory/holders-browser-sheet";
import { IntakeDialog } from "@/features/inventory/intake-dialog";
import { InventorySubnav } from "@/features/inventory/inventory-subnav";
import { buildUnitColumns } from "@/features/inventory/unit-columns";
import { roleLabelFor } from "@/lib/auth/session";
import {
  STOCK_UNIT_STATUS_OPTIONS,
  canManageStock,
  getHolderBreakdown,
  getStockOverview,
  getStockTypes,
  getStockUnits,
  stockStatusLabel,
  stockStatusTone,
  type StockHolderBreakdownRow,
  type StockItemType,
  type StockOverview,
  type StockUnitStatus,
} from "@/lib/api/stock";
import { useAuth } from "@/lib/auth/auth-context";
import { filterValue, useListFilters } from "@/lib/hooks/use-list-filters";
import { useUserData } from "@/lib/hooks/use-user-data";
import type { AppRole } from "@/types";

const PAGE_SIZE = 20;
/** Two rows on xl (3 cols) / three rows on md (2 cols). */
const HOLDER_PREVIEW_LIMIT = 6;

const OVERVIEW_STATUSES: StockUnitStatus[] = [
  "in_warehouse",
  "in_transit",
  "with_holder",
  "sold",
];

function typeDetailsForStatus(
  overview: StockOverview,
  status?: StockUnitStatus,
) {
  return overview.byType
    .map((row) => ({
      label: row.type.label,
      value: status ? (row.byStatus[status] ?? 0) : row.total,
    }))
    .filter((row) => row.value > 0);
}

export default function InventoryPage() {
  const { user } = useAuth();
  const [types, setTypes] = useState<StockItemType[]>([]);
  const [overview, setOverview] = useState<StockOverview | null>(null);
  const [overviewError, setOverviewError] = useState<string | null>(null);
  const [overviewLoading, setOverviewLoading] = useState(true);
  const [intakeOpen, setIntakeOpen] = useState(false);
  const [assignOpen, setAssignOpen] = useState(false);
  const [holdersSheetOpen, setHoldersSheetOpen] = useState(false);
  const [holders, setHolders] = useState<StockHolderBreakdownRow[]>([]);
  const [listVersion, setListVersion] = useState(0);

  const { filters, applied, key, setFilters, setPage } = useListFilters({
    search: "",
    typeKey: "all",
    status: "all",
    holderUserId: "all",
  });

  const columns = useMemo(() => buildUnitColumns(), []);

  const loadMeta = useCallback(async () => {
    setOverviewLoading(true);
    setOverviewError(null);
    try {
      const [overviewData, typeRows, holderRows] = await Promise.all([
        getStockOverview(),
        getStockTypes({ includeDisabled: true }),
        getHolderBreakdown(),
      ]);
      setOverview(overviewData);
      setTypes(typeRows);
      setHolders(holderRows);
    } catch (err) {
      setOverviewError(
        err instanceof Error ? err.message : "Could not load inventory overview",
      );
    } finally {
      setOverviewLoading(false);
    }
  }, []);

  useEffect(() => {
    if (canManageStock(user)) void loadMeta();
  }, [user, loadMeta, listVersion]);

  const listState = useUserData(
    () =>
      getStockUnits({
        page: applied.page,
        pageSize: PAGE_SIZE,
        search: applied.search,
        typeKey: filterValue(applied.typeKey),
        status: filterValue<StockUnitStatus>(applied.status),
        holderUserId: filterValue(applied.holderUserId),
      }),
    `stock-units:${key}:${listVersion}`,
  );

  const typeOptions = useMemo(
    () =>
      types
        .filter((t) => t.enabled || t.unitCount > 0)
        .map((t) => ({ value: t.key, label: t.label })),
    [types],
  );

  if (user && !canManageStock(user)) return <PermissionDenied />;

  function refreshAll() {
    setListVersion((v) => v + 1);
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Stock"
        description="SIMs are tracked by quantity (serial at sale). Routers and smartphones stay fully serialized."
        actions={
          <>
            <Button
              type="button"
              variant="secondary"
              onClick={() => setAssignOpen(true)}
            >
              <Send className="h-4 w-4" />
              Assign
            </Button>
            <Button type="button" onClick={() => setIntakeOpen(true)}>
              <PackagePlus className="h-4 w-4" />
              Intake devices
            </Button>
          </>
        }
      />
      <InventorySubnav />

      {overviewError ? (
        <ErrorState
          title="Could not load overview"
          description={overviewError}
          onRetry={() => void loadMeta()}
        />
      ) : overviewLoading || !overview ? (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-5">
          {Array.from({ length: 5 }).map((_, i) => (
            <Skeleton key={i} className="h-36 w-full" />
          ))}
        </div>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-5">
          <StatSummaryCard
            label="Total units"
            value={overview.total.toLocaleString()}
            details={typeDetailsForStatus(overview)}
          />
          {OVERVIEW_STATUSES.map((status) => (
            <StatSummaryCard
              key={status}
              label={stockStatusLabel(status)}
              value={(overview.byStatus[status] ?? 0).toLocaleString()}
              tone={stockStatusTone(status)}
              details={typeDetailsForStatus(overview, status)}
            />
          ))}
          {overview.soldThisMonth ? (
            <StatSummaryCard
              label="Sold this month"
              value={overview.soldThisMonth.total.toLocaleString()}
              tone="success"
              details={[
                {
                  label: "Serial stock",
                  value: overview.soldThisMonth.serial,
                },
                {
                  label: "Non-serialized",
                  value: overview.soldThisMonth.nonSerialized,
                },
              ]}
            />
          ) : null}
        </div>
      )}

      {(overview?.byType.length ?? types.filter((t) => t.enabled).length) >
      0 ? (
        <div className="flex flex-wrap gap-2">
          {(overview?.byType.length
            ? overview.byType
            : types
                .filter((t) => t.enabled)
                .map((type) => ({
                  type: {
                    id: type.id,
                    key: type.key,
                    label: type.label,
                    trackingMode: type.trackingMode,
                  },
                  total: type.unitCount,
                }))
          ).map((row) => (
            <button
              key={row.type.id}
              type="button"
              onClick={() =>
                setFilters({
                  typeKey:
                    filters.typeKey === row.type.key ? "all" : row.type.key,
                })
              }
              className={`rounded-[var(--radius-md)] border px-3 py-1.5 text-left text-sm transition-colors ${
                filters.typeKey === row.type.key
                  ? "border-primary bg-primary/5"
                  : "border-border hover:bg-muted/40"
              }`}
            >
              <span className="font-medium">{row.type.label}</span>
              <span className="ml-2 tabular-nums text-muted-foreground">
                {row.total.toLocaleString()}
              </span>
              {row.type.trackingMode === "quantity" ? (
                <span className="ml-1.5 text-[10px] uppercase tracking-wide text-muted-foreground">
                  qty
                </span>
              ) : null}
            </button>
          ))}
        </div>
      ) : null}

      {holders.length > 0 ? (
        <div className="space-y-2">
          <div className="flex items-center justify-between gap-3">
            <p className="text-sm font-medium">Stock by holder</p>
            {holders.length > HOLDER_PREVIEW_LIMIT ? (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="h-auto px-2 py-1 text-sm text-primary"
                onClick={() => setHoldersSheetOpen(true)}
              >
                See all ({holders.length})
              </Button>
            ) : null}
          </div>
          <div className="grid gap-2 md:grid-cols-2 xl:grid-cols-3">
            {[...holders]
              .sort(
                (a, b) =>
                  b.total - a.total ||
                  a.holder.name.localeCompare(b.holder.name),
              )
              .slice(0, HOLDER_PREVIEW_LIMIT)
              .map((row) => (
                <button
                  key={row.holder.id}
                  type="button"
                  onClick={() =>
                    setFilters({
                      holderUserId:
                        filters.holderUserId === row.holder.id
                          ? "all"
                          : row.holder.id,
                    })
                  }
                  className={`rounded-[var(--radius-md)] border p-3 text-left transition-colors ${
                    filters.holderUserId === row.holder.id
                      ? "border-primary bg-primary/5"
                      : "border-border hover:bg-muted/30"
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="text-sm font-medium">{row.holder.name}</p>
                      <p className="text-xs text-muted-foreground">
                        {roleLabelFor(row.holder.role as AppRole)}
                        {row.holder.workingDistrict
                          ? ` · ${row.holder.workingDistrict}`
                          : ""}
                      </p>
                    </div>
                    <p className="text-sm font-semibold tabular-nums">
                      {row.total}
                    </p>
                  </div>
                  <p className="mt-2 text-xs text-muted-foreground">
                    {(row.byStatus.with_holder ?? 0).toLocaleString()} on hand
                    (accepted) ·{" "}
                    {(row.byStatus.in_transit ?? 0).toLocaleString()} in transit
                    {row.pendingAssignments > 0
                      ? ` · ${row.pendingAssignments} pending handoff${row.pendingAssignments === 1 ? "" : "s"}`
                      : ""}
                  </p>
                </button>
              ))}
          </div>
        </div>
      ) : null}

      <FilterBar
        searchPlaceholder="Search serial or notes…"
        searchValue={filters.search}
        onSearchChange={(search) => setFilters({ search })}
        filters={
          <>
            <FilterSelect
              value={filters.typeKey}
              onChange={(typeKey) => setFilters({ typeKey })}
              placeholder="Type"
              allLabel="All types"
              options={typeOptions}
              widthClass="w-[210px]"
            />
            <FilterSelect
              value={filters.status}
              onChange={(status) => setFilters({ status })}
              placeholder="Status"
              allLabel="All statuses"
              options={STOCK_UNIT_STATUS_OPTIONS}
              widthClass="w-[180px]"
            />
          </>
        }
      />

      <CoapListTable
        state={listState}
        columns={columns}
        page={filters.page}
        pageSize={PAGE_SIZE}
        onPageChange={setPage}
        emptyTitle="No devices yet"
        emptyDescription="Intake SIM or router serials to start the warehouse ledger."
      />

      <IntakeDialog
        open={intakeOpen}
        onOpenChange={setIntakeOpen}
        types={types}
        defaultTypeKey={
          filters.typeKey !== "all" ? filters.typeKey : undefined
        }
        onCompleted={refreshAll}
      />

      <AssignDialog
        open={assignOpen}
        onOpenChange={setAssignOpen}
        types={types}
        defaultTypeKey={
          filters.typeKey !== "all" ? filters.typeKey : undefined
        }
        onCompleted={refreshAll}
      />

      <HoldersBrowserSheet
        open={holdersSheetOpen}
        onOpenChange={setHoldersSheetOpen}
        holders={holders}
        selectedHolderId={
          filters.holderUserId !== "all" ? filters.holderUserId : undefined
        }
        onSelectHolder={(holderId) =>
          setFilters({ holderUserId: holderId ?? "all" })
        }
      />
    </div>
  );
}

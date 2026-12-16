"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { PackageCheck } from "lucide-react";
import { ErrorState } from "@/components/shared/error-state";
import { FilterBar } from "@/components/shared/filter-bar";
import { FilterSelect } from "@/components/shared/filter-select";
import { PageHeader } from "@/components/shared/page-header";
import { PermissionDenied } from "@/components/shared/permission-denied";
import { StatSummaryCard } from "@/components/shared/stat-summary-card";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { CoapListTable } from "@/features/coap/coap-list-table";
import { QuantityStockPanel } from "@/features/inventory/quantity-stock-panel";
import { buildUnitColumns } from "@/features/inventory/unit-columns";
import { AssignDialog } from "@/features/inventory/assign-dialog";
import {
  STOCK_UNIT_STATUS_OPTIONS,
  canPeerAssignStock,
  canUseMyStock,
  getMyStockOverview,
  getStockTypes,
  getStockUnits,
  stockStatusLabel,
  stockStatusTone,
  type StockItemType,
  type StockOverview,
  type StockUnitStatus,
} from "@/lib/api/stock";
import { useAuth } from "@/lib/auth/auth-context";
import { filterValue, useListFilters } from "@/lib/hooks/use-list-filters";
import { useUserData } from "@/lib/hooks/use-user-data";

const PAGE_SIZE = 20;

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

export default function MyStockPage() {
  const { user } = useAuth();
  const [overview, setOverview] = useState<StockOverview | null>(null);
  const [metaError, setMetaError] = useState<string | null>(null);
  const [metaLoading, setMetaLoading] = useState(true);
  const [assignOpen, setAssignOpen] = useState(false);
  const [types, setTypes] = useState<StockItemType[]>([]);

  const { filters, applied, key, setFilters, setPage } = useListFilters({
    search: "",
    /** Current stock by default — use Sold to see past sales. */
    status: "with_holder",
  });

  const columns = useMemo(
    () => buildUnitColumns({ detailBasePath: "/my-stock/units" }),
    [],
  );

  const loadMeta = useCallback(async () => {
    setMetaLoading(true);
    setMetaError(null);
    try {
      const [nextOverview, nextTypes] = await Promise.all([
        getMyStockOverview(),
        canPeerAssignStock(user) ? getStockTypes() : Promise.resolve([]),
      ]);
      setOverview(nextOverview);
      setTypes(nextTypes);
    } catch (err) {
      setMetaError(
        err instanceof Error ? err.message : "Could not load my stock",
      );
    } finally {
      setMetaLoading(false);
    }
  }, [user]);

  useEffect(() => {
    if (canUseMyStock(user)) void loadMeta();
  }, [user, loadMeta]);

  const peerAssign = canPeerAssignStock(user);

  const listState = useUserData(
    () =>
      getStockUnits({
        page: applied.page,
        pageSize: PAGE_SIZE,
        search: applied.search,
        status: filterValue<StockUnitStatus>(applied.status),
        mine: true,
      }),
    `my-stock-units:${key}:${user?.email ?? ""}`,
  );

  if (user && !canUseMyStock(user)) return <PermissionDenied />;

  const isAdmin = user?.role === "ADMIN";

  return (
    <div className="space-y-6">
      <PageHeader
        title="My stock"
        description={
          isAdmin
            ? "Warehouse and devices you hold personally — not stock already assigned to a TC or COA."
            : "On hand counts only after you accept. Incoming assignments show under In transit until confirmed."
        }
        actions={
          <div className="flex flex-wrap gap-2">
            {peerAssign ? (
              <Button type="button" onClick={() => setAssignOpen(true)}>
                Transfer stock
              </Button>
            ) : null}
            <Button asChild variant="secondary">
              <Link href="/my-stock/returns">Return to office</Link>
            </Button>
          </div>
        }
      />

      {metaError ? (
        <ErrorState
          title="Could not load stock summary"
          description={metaError}
          onRetry={() => void loadMeta()}
        />
      ) : metaLoading || !overview ? (
        <div className="grid gap-3 sm:grid-cols-3">
          {Array.from({ length: 3 }).map((_, i) => (
            <Skeleton key={i} className="h-36 w-full" />
          ))}
        </div>
      ) : (
        <>
          {(overview.pendingIncoming ?? 0) > 0 ? (
            <Card className="border-amber-300/70 bg-amber-50/40 dark:border-warning/30 dark:bg-warning-bg/40">
              <CardContent className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5">
                <div className="space-y-1">
                  <p className="flex items-center gap-2 text-sm font-semibold">
                    <PackageCheck className="h-4 w-4" />
                    Incoming devices need confirmation
                  </p>
                  <p className="text-sm text-muted-foreground">
                    {overview.pendingIncoming} assignment
                    {overview.pendingIncoming === 1 ? "" : "s"} waiting for you
                    to accept or flag missing/wrong items. Open the list to
                    review every batch.
                  </p>
                </div>
                <Button asChild>
                  <Link href="/my-stock/incoming">Review incoming</Link>
                </Button>
              </CardContent>
            </Card>
          ) : null}

          {(overview.pendingOutgoing ?? 0) > 0 ? (
            <Card>
              <CardContent className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5">
                <div className="space-y-1">
                  <p className="text-sm font-semibold">Outgoing transfers pending</p>
                  <p className="text-sm text-muted-foreground">
                    {overview.pendingOutgoing} transfer
                    {overview.pendingOutgoing === 1 ? "" : "s"} waiting for the
                    other person to confirm. You can cancel while still pending.
                  </p>
                </div>
                <Button asChild variant="secondary">
                  <Link href="/my-stock/outgoing">View outgoing</Link>
                </Button>
              </CardContent>
            </Card>
          ) : null}

          <div className="grid gap-3 sm:grid-cols-3">
            <StatSummaryCard
              label={isAdmin ? "Usable stock" : "On hand"}
              value={overview.total.toLocaleString()}
              details={typeDetailsForStatus(overview)}
            />
            {(
              (isAdmin
                ? ["in_warehouse", "with_holder"]
                : ["in_transit", "with_holder"]) as StockUnitStatus[]
            ).map((status) => (
              <StatSummaryCard
                key={status}
                label={
                  status === "with_holder" && !isAdmin
                    ? "Accepted"
                    : stockStatusLabel(status)
                }
                value={(overview.byStatus[status] ?? 0).toLocaleString()}
                tone={stockStatusTone(status)}
                details={typeDetailsForStatus(overview, status)}
              />
            ))}
          </div>

          <QuantityStockPanel
            rows={overview.quantityBalances ?? []}
            audience={isAdmin ? "admin" : "holder"}
          />
        </>
      )}

      <div className="space-y-3">
        <div>
          <h2 className="text-sm font-semibold">Serialized devices</h2>
          <p className="text-xs text-muted-foreground">
            Routers, smartphones, and any legacy units with serial numbers.
            Quantity SIMs are listed in the section above — not in this table.
          </p>
        </div>

        <FilterBar
          searchPlaceholder="Search serial or notes…"
          searchValue={filters.search}
          onSearchChange={(search) => setFilters({ search })}
          filters={
            <FilterSelect
              value={filters.status}
              onChange={(status) => setFilters({ status })}
              placeholder="Status"
              allLabel="All statuses"
              options={STOCK_UNIT_STATUS_OPTIONS.filter((o) =>
                (
                  isAdmin
                    ? [
                        "in_warehouse",
                        "in_transit",
                        "with_holder",
                        "sold",
                        "returned_by_customer",
                      ]
                    : [
                        "in_transit",
                        "with_holder",
                        "sold",
                        "returned_by_customer",
                      ]
                ).includes(o.value),
              )}
              widthClass="w-[180px]"
            />
          }
        />

        <CoapListTable
          state={listState}
          columns={columns}
          page={filters.page}
          pageSize={PAGE_SIZE}
          onPageChange={setPage}
          emptyTitle="No serialized devices on hand"
          emptyDescription="Quantity SIMs appear above. Serialized routers and phones show here after you accept them."
        />
      </div>

      {peerAssign ? (
        <AssignDialog
          open={assignOpen}
          onOpenChange={setAssignOpen}
          types={types}
          source="holder"
          onCompleted={() => {
            void loadMeta();
            listState.reload();
          }}
        />
      ) : null}
    </div>
  );
}

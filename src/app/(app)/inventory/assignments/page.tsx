"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { FilterBar } from "@/components/shared/filter-bar";
import { FilterSelect } from "@/components/shared/filter-select";
import { OptionSelect } from "@/components/shared/option-select";
import { PageHeader } from "@/components/shared/page-header";
import { PermissionDenied } from "@/components/shared/permission-denied";
import { StatusBadge } from "@/components/shared/status-badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { CoapListTable } from "@/features/coap/coap-list-table";
import type { DataTableColumn } from "@/components/shared/data-table";
import { InventorySubnav } from "@/features/inventory/inventory-subnav";
import {
  canManageStock,
  formatTransferContents,
  getAssignableHolders,
  getHolderBreakdown,
  getHolderUnits,
  getStockTransfers,
  isQuantityTransfer,
  transferStatusLabel,
  transferStatusTone,
  type StockHolderBreakdownRow,
  type StockTransfer,
  type StockTransferStatus,
} from "@/lib/api/stock";
import { useAuth } from "@/lib/auth/auth-context";
import { filterValue, useListFilters } from "@/lib/hooks/use-list-filters";
import { useUserData } from "@/lib/hooks/use-user-data";

const PAGE_SIZE = 20;

const STATUS_OPTIONS = [
  { value: "pending", label: "Pending" },
  { value: "accepted", label: "Accepted" },
  { value: "partially_accepted", label: "Partially accepted" },
  { value: "declined", label: "Declined" },
  { value: "cancelled", label: "Cancelled" },
];

const SORT_OPTIONS = [
  { value: "newest", label: "Newest first" },
  { value: "oldest", label: "Oldest first" },
];

export default function InventoryAssignmentsPage() {
  const { user } = useAuth();
  const { filters, applied, key, setFilters, setPage } = useListFilters({
    search: "",
    status: "all",
    userId: "all",
    from: "",
    to: "",
    sort: "newest",
  });

  const holders = useUserData(
    () => getAssignableHolders(),
    "inventory-assignable-holders",
  );

  const userOptions = useMemo(
    () =>
      (holders.data ?? []).map((holder) => ({
        value: holder.id,
        label: `${holder.name} · ${holder.role.replaceAll("_", " ")}`,
      })),
    [holders.data],
  );

  const columns = useMemo((): DataTableColumn<StockTransfer>[] => {
    return [
      {
        id: "created",
        header: "Created",
        cell: (row) => new Date(row.createdAt).toLocaleString(),
      },
      {
        id: "from",
        header: "From",
        cell: (row) => (
          <div>
            <p className="font-medium">
              {row.fromUser?.name ?? "Warehouse"}
            </p>
            <p className="text-xs text-muted-foreground">
              {row.fromUser?.email ?? "Office stock"}
            </p>
          </div>
        ),
      },
      {
        id: "to",
        header: "Assignee",
        cell: (row) => (
          <div>
            <p className="font-medium">{row.toUser.name}</p>
            <p className="text-xs text-muted-foreground">{row.toUser.email}</p>
          </div>
        ),
      },
      {
        id: "items",
        header: "Contents",
        cell: (row) => (
          <div>
            <p className="font-medium tabular-nums">
              {formatTransferContents(row)}
            </p>
            {isQuantityTransfer(row) ? (
              <p className="text-xs text-muted-foreground">Quantity assign</p>
            ) : null}
          </div>
        ),
      },
      {
        id: "status",
        header: "Status",
        cell: (row) => (
          <StatusBadge
            label={transferStatusLabel(row.status)}
            tone={transferStatusTone(row.status)}
          />
        ),
      },
      {
        id: "flags",
        header: "Flags",
        cell: (row) => {
          if (isQuantityTransfer(row)) return "—";
          const flagged = row.items.filter((item) =>
            ["missing", "wrong", "declined"].includes(item.decision),
          );
          if (flagged.length === 0) return "—";
          return flagged
            .slice(0, 3)
            .map((item) => `${item.serial}:${item.decision}`)
            .join(", ");
        },
      },
      {
        id: "actions",
        header: "",
        cell: (row) => (
          <Button asChild size="sm" variant="secondary">
            <Link href={`/inventory/assignments/${row.id}`}>Open</Link>
          </Button>
        ),
      },
    ];
  }, []);

  const selectedUserId = filterValue(applied.userId);
  const [holdings, setHoldings] = useState<StockHolderBreakdownRow | null>(
    null,
  );
  const [holdingsLoading, setHoldingsLoading] = useState(false);
  const [holderSerialPreview, setHolderSerialPreview] = useState<
    Array<{ id: string; serial: string; typeLabel: string; status: string }>
  >([]);

  useEffect(() => {
    if (!selectedUserId) {
      setHoldings(null);
      setHolderSerialPreview([]);
      return;
    }
    let cancelled = false;
    setHoldingsLoading(true);
    void (async () => {
      try {
        const [breakdown, units] = await Promise.all([
          getHolderBreakdown(),
          getHolderUnits(selectedUserId, {
            status: "all_unsold",
            page: 1,
            pageSize: 8,
          }),
        ]);
        if (cancelled) return;
        setHoldings(
          breakdown.find((row) => row.holder.id === selectedUserId) ?? null,
        );
        setHolderSerialPreview(
          units.data.map((u) => ({
            id: u.id,
            serial: u.serial,
            typeLabel: u.type.label,
            status: u.status,
          })),
        );
      } catch {
        if (!cancelled) {
          setHoldings(null);
          setHolderSerialPreview([]);
        }
      } finally {
        if (!cancelled) setHoldingsLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [selectedUserId]);

  const listState = useUserData(
    () =>
      getStockTransfers({
        page: applied.page,
        pageSize: PAGE_SIZE,
        kind: "assignment",
        status: filterValue<StockTransferStatus>(applied.status),
        userId: filterValue(applied.userId),
        search: applied.search.trim() || undefined,
        createdFrom: applied.from || undefined,
        createdTo: applied.to || undefined,
        sort: applied.sort === "oldest" ? "oldest" : "newest",
      }),
    `inventory-assignments:${key}`,
  );

  if (user && !canManageStock(user)) return <PermissionDenied />;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Assignments"
        description="Warehouse handoffs and TC/COA peer transfers, including accept/reject outcomes. Filter one user to see their current holdings."
      />
      <InventorySubnav />

      <FilterBar
        searchValue={filters.search}
        onSearchChange={(search) => setFilters({ search })}
        searchPlaceholder="Search assignee, serial, note…"
        filters={
          <div className="flex flex-wrap items-end gap-2">
            <label className="space-y-1 text-xs text-muted-foreground">
              From
              <Input
                type="date"
                value={filters.from}
                onChange={(e) => setFilters({ from: e.target.value })}
                className="h-11 w-[148px]"
              />
            </label>
            <label className="space-y-1 text-xs text-muted-foreground">
              To
              <Input
                type="date"
                value={filters.to}
                onChange={(e) => setFilters({ to: e.target.value })}
                className="h-11 w-[148px]"
              />
            </label>
            <FilterSelect
              placeholder="Status"
              value={filters.status}
              allLabel="All statuses"
              options={STATUS_OPTIONS}
              onChange={(status) => setFilters({ status })}
              widthClass="w-[150px]"
            />
            <FilterSelect
              placeholder="User"
              value={filters.userId}
              allLabel="All users"
              options={userOptions}
              onChange={(userId) => setFilters({ userId })}
              widthClass="w-[200px]"
            />
            <OptionSelect
              value={filters.sort}
              onChange={(sort) => setFilters({ sort })}
              options={SORT_OPTIONS}
              placeholder="Sort"
              widthClass="w-[140px]"
            />
          </div>
        }
      />

      {selectedUserId ? (
        <Card>
          <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2 space-y-0">
            <CardTitle className="text-base">
              Current holdings
              {holdings ? ` · ${holdings.holder.name}` : ""}
            </CardTitle>
            <Button asChild size="sm" variant="secondary">
              <Link href="/inventory/holders">Open holders</Link>
            </Button>
          </CardHeader>
          <CardContent className="space-y-3 text-sm">
            {holdingsLoading ? (
              <Skeleton className="h-16 w-full" />
            ) : holdings ? (
              <>
                <div className="flex flex-wrap gap-2">
                  {(holdings.byType ?? []).map((row) => (
                    <span
                      key={row.typeKey}
                      className="rounded-[var(--radius-sm)] border border-border px-2.5 py-1 text-xs"
                    >
                      {row.typeLabel}:{" "}
                      <strong>{row.withHolder + row.inTransit}</strong>
                      <span className="text-muted-foreground">
                        {" "}
                        (hand {row.withHolder}
                        {row.inTransit ? ` · transit ${row.inTransit}` : ""})
                      </span>
                    </span>
                  ))}
                </div>
                {holderSerialPreview.length > 0 ? (
                  <ul className="space-y-1 text-foreground-secondary">
                    {holderSerialPreview.map((u) => (
                      <li key={u.id} className="flex flex-wrap gap-2">
                        <span className="font-mono text-foreground">
                          {u.serial}
                        </span>
                        <span>{u.typeLabel}</span>
                        <span className="text-xs text-muted-foreground">
                          {u.status}
                        </span>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="text-muted-foreground">
                    No serialized units on hand (quantity pools may still
                    apply).
                  </p>
                )}
              </>
            ) : (
              <p className="text-muted-foreground">
                No holdings snapshot for this user.
              </p>
            )}
          </CardContent>
        </Card>
      ) : null}

      <CoapListTable
        state={listState}
        columns={columns}
        page={applied.page}
        pageSize={PAGE_SIZE}
        onPageChange={setPage}
        emptyTitle="No assignments yet"
        emptyDescription="Assign warehouse serials from Devices & stock to see them here."
      />
    </div>
  );
}

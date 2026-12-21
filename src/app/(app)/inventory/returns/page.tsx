"use client";

import { useMemo } from "react";
import Link from "next/link";
import { FilterBar } from "@/components/shared/filter-bar";
import { FilterSelect } from "@/components/shared/filter-select";
import { OptionSelect } from "@/components/shared/option-select";
import { PageHeader } from "@/components/shared/page-header";
import { PermissionDenied } from "@/components/shared/permission-denied";
import { StatusBadge } from "@/components/shared/status-badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { CoapListTable } from "@/features/coap/coap-list-table";
import type { DataTableColumn } from "@/components/shared/data-table";
import { InventorySubnav } from "@/features/inventory/inventory-subnav";
import { UserProfileLink } from "@/features/users/user-profile-link";
import {
  canManageStock,
  formatTransferContents,
  getAssignableHolders,
  getStockTransfers,
  isQuantityTransfer,
  returnReasonLabel,
  transferStatusLabel,
  transferStatusTone,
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

/** Admin returns list with search, holder, status, and date filters. */
export default function InventoryReturnsPage() {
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
        id: "holder",
        header: "Holder",
        cell: (row) =>
          row.fromUser ? (
            <UserProfileLink
              userId={row.fromUser.id}
              name={row.fromUser.name}
            />
          ) : (
            "—"
          ),
      },
      {
        id: "created",
        header: "Created",
        cell: (row) => new Date(row.createdAt).toLocaleString(),
      },
      {
        id: "items",
        header: "Contents",
        cell: (row) => formatTransferContents(row),
      },
      {
        id: "reason",
        header: "Reason",
        cell: (row) => returnReasonLabel(row.reasonCode),
      },
      {
        id: "status",
        header: "Status",
        cell: (row) => (
          <StatusBadge
            label={
              isQuantityTransfer(row) && row.status === "accepted"
                ? "Returned"
                : transferStatusLabel(row.status)
            }
            tone={transferStatusTone(row.status)}
          />
        ),
      },
      {
        id: "confirm",
        header: "Confirmations",
        cell: (row) =>
          `H:${row.holderConfirmed ? "✓" : "·"} O:${row.officeConfirmed ? "✓" : "·"}`,
      },
      {
        id: "actions",
        header: "",
        cell: (row) => (
          <Button asChild variant="ghost" size="sm">
            <Link href={`/inventory/returns/${row.id}`}>Open</Link>
          </Button>
        ),
      },
    ];
  }, []);

  const state = useUserData(
    () =>
      getStockTransfers({
        page: applied.page,
        pageSize: PAGE_SIZE,
        kind: "return",
        status: filterValue<StockTransferStatus>(applied.status),
        userId: filterValue(applied.userId),
        search: applied.search.trim() || undefined,
        createdFrom: applied.from || undefined,
        createdTo: applied.to || undefined,
        sort: applied.sort === "oldest" ? "oldest" : "newest",
      }),
    `admin-returns:${key}`,
  );

  if (user && !canManageStock(user)) return <PermissionDenied />;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Returns"
        description="Review TC/COA returns. Confirm receipt so warehouse stock updates for SIM quantity and serialized devices. Faulty serialized returns enter the faulty queue."
      />
      <InventorySubnav />

      <FilterBar
        searchValue={filters.search}
        onSearchChange={(search) => setFilters({ search })}
        searchPlaceholder="Search holder, serial, note…"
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
              placeholder="Holder"
              value={filters.userId}
              allLabel="All holders"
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

      <CoapListTable
        state={state}
        columns={columns}
        page={filters.page}
        pageSize={PAGE_SIZE}
        onPageChange={setPage}
        emptyTitle="No return applications"
        emptyDescription="Returns appear here when holders submit devices back to the warehouse."
      />
    </div>
  );
}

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

/** Admin assignment ledger with search, status, person, and date filters. */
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
              {row.fromUser ? (
                <UserProfileLink
                  userId={row.fromUser.id}
                  name={row.fromUser.name}
                />
              ) : (
                "Warehouse"
              )}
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
            <p className="font-medium">
              <UserProfileLink userId={row.toUser.id} name={row.toUser.name} />
            </p>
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
        description="Warehouse handoffs and TC/COA peer transfers, including accept/reject outcomes. Open a person to see current stock and history."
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
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-[var(--radius-lg)] border border-border bg-surface px-4 py-3 text-sm">
          <p className="text-foreground-secondary">
            Showing transfers for one person.
          </p>
          <Button asChild size="sm" variant="secondary">
            <Link href={`/users/${selectedUserId}?tab=stock`}>
              Open stock and history
            </Link>
          </Button>
        </div>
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

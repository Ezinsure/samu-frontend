"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  DataTable,
  type DataTableColumn,
} from "@/components/shared/data-table";
import { ErrorState } from "@/components/shared/error-state";
import { FilterBar } from "@/components/shared/filter-bar";
import { FilterSelect } from "@/components/shared/filter-select";
import { PageHeader } from "@/components/shared/page-header";
import { PermissionDenied } from "@/components/shared/permission-denied";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { InventorySubnav } from "@/features/inventory/inventory-subnav";
import { UserProfileLink } from "@/features/users/user-profile-link";
import { roleLabelFor } from "@/lib/auth/session";
import {
  canManageStock,
  getHolderBreakdown,
  type StockHolderBreakdownRow,
} from "@/lib/api/stock";
import { useAuth } from "@/lib/auth/auth-context";
import { useListFilters } from "@/lib/hooks/use-list-filters";
import type { AppRole } from "@/types";

const PAGE_SIZE = 25;

function typeCountLabel(row: StockHolderBreakdownRow, typeKey: string) {
  const match = row.byType?.find((t) => t.typeKey === typeKey);
  if (!match) return "0";
  return String(match.withHolder);
}

export default function InventoryHoldersPage() {
  const { user } = useAuth();
  const [rows, setRows] = useState<StockHolderBreakdownRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const { filters, applied, key, setFilters, setPage } = useListFilters({
    search: "",
    role: "all",
    district: "all",
  });

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await getHolderBreakdown();
      setRows(data);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not load holders",
      );
      setRows([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (canManageStock(user)) void load();
  }, [user, load]);

  const roleOptions = useMemo(() => {
    const roles = new Set(rows.map((r) => r.holder.role));
    return [...roles].map((role) => ({
      value: role,
      label: roleLabelFor(role as AppRole),
    }));
  }, [rows]);

  const districtOptions = useMemo(() => {
    const districts = new Set(
      rows
        .map((r) => r.holder.workingDistrict?.trim())
        .filter((d): d is string => Boolean(d)),
    );
    return [...districts].sort().map((d) => ({ value: d, label: d }));
  }, [rows]);

  const filtered = useMemo(() => {
    const q = applied.search.trim().toLowerCase();
    return rows.filter((row) => {
      if (applied.role !== "all" && row.holder.role !== applied.role) {
        return false;
      }
      if (
        applied.district !== "all" &&
        (row.holder.workingDistrict ?? "") !== applied.district
      ) {
        return false;
      }
      if (!q) return true;
      const hay = [
        row.holder.name,
        row.holder.email,
        row.holder.workingDistrict ?? "",
        roleLabelFor(row.holder.role as AppRole),
      ]
        .join(" ")
        .toLowerCase();
      return hay.includes(q);
    });
  }, [rows, applied, key]);

  const pageRows = useMemo(() => {
    const start = (applied.page - 1) * PAGE_SIZE;
    return filtered.slice(start, start + PAGE_SIZE);
  }, [filtered, applied.page]);

  const typeKeys = useMemo(() => {
    const map = new Map<string, string>();
    for (const row of rows) {
      for (const t of row.byType ?? []) {
        map.set(t.typeKey, t.typeLabel);
      }
    }
    return [...map.entries()].map(([typeKey, typeLabel]) => ({
      typeKey,
      typeLabel,
    }));
  }, [rows]);

  const columns = useMemo((): DataTableColumn<StockHolderBreakdownRow>[] => {
    const base: DataTableColumn<StockHolderBreakdownRow>[] = [
      {
        id: "name",
        header: "Holder",
        cell: (row) => (
          <div>
            <UserProfileLink
              userId={row.holder.id}
              name={row.holder.name}
              className="text-sm"
            />
            <p className="text-xs text-muted-foreground">{row.holder.email}</p>
          </div>
        ),
      },
      {
        id: "role",
        header: "Role",
        cell: (row) => roleLabelFor(row.holder.role as AppRole),
      },
      {
        id: "district",
        header: "District",
        cell: (row) => row.holder.workingDistrict ?? "—",
      },
    ];

    for (const t of typeKeys) {
      base.push({
        id: `type-${t.typeKey}`,
        header: t.typeLabel,
        align: "right",
        cell: (row) => (
          <span className="tabular-nums">{typeCountLabel(row, t.typeKey)}</span>
        ),
      });
    }

    base.push(
      {
        id: "inTransit",
        header: "In transit",
        align: "right",
        cell: (row) => (
          <span className="tabular-nums">
            {(row.byStatus.in_transit ?? 0).toLocaleString()}
          </span>
        ),
      },
      {
        id: "total",
        header: "On hand",
        align: "right",
        cell: (row) => (
          <span className="font-semibold tabular-nums">{row.total}</span>
        ),
      },
      {
        id: "open",
        header: "",
        align: "right",
        cell: (row) => (
          <Button asChild size="sm" variant="secondary">
            <Link href={`/users/${row.holder.id}?tab=stock`}>Open</Link>
          </Button>
        ),
      },
    );

    return base;
  }, [typeKeys]);

  if (!canManageStock(user)) {
    return <PermissionDenied />;
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Holders"
        description="On-hand and in-transit stock across territory coordinators and COAs. Open a holder to see devices, SIMs, and transfer history."
      />
      <InventorySubnav />

      <FilterBar
        searchValue={filters.search}
        onSearchChange={(search) => setFilters({ search })}
        searchPlaceholder="Search holders…"
        filters={
          <>
            <FilterSelect
              value={filters.role}
              onChange={(role) => setFilters({ role })}
              placeholder="Role"
              allLabel="All roles"
              options={roleOptions}
              widthClass="w-[180px]"
            />
            <FilterSelect
              value={filters.district}
              onChange={(district) => setFilters({ district })}
              placeholder="District"
              allLabel="All districts"
              options={districtOptions}
              widthClass="w-[180px]"
            />
          </>
        }
      />

      {loading ? (
        <div className="space-y-2">
          <Skeleton className="h-10 w-full" />
          <Skeleton className="h-48 w-full" />
        </div>
      ) : error ? (
        <ErrorState title="Could not load holders" description={error} />
      ) : (
        <DataTable
          columns={columns}
          data={pageRows}
          getRowId={(row) => row.holder.id}
          emptyTitle="No holders found"
          emptyDescription="Active TC and COA accounts will appear here."
          page={applied.page}
          pageSize={PAGE_SIZE}
          total={filtered.length}
          onPageChange={setPage}
        />
      )}
    </div>
  );
}

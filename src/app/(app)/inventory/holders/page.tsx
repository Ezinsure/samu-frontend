"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  DataTable,
  type DataTableColumn,
} from "@/components/shared/data-table";
import { ErrorState } from "@/components/shared/error-state";
import { FilterBar } from "@/components/shared/filter-bar";
import { FilterSelect } from "@/components/shared/filter-select";
import { PageHeader } from "@/components/shared/page-header";
import { PermissionDenied } from "@/components/shared/permission-denied";
import { StatusBadge } from "@/components/shared/status-badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { InventorySubnav } from "@/features/inventory/inventory-subnav";
import { roleLabelFor } from "@/lib/auth/session";
import {
  canManageStock,
  getHolderBreakdown,
  getHolderUnits,
  stockStatusLabel,
  stockStatusTone,
  type HolderUnitRow,
  type HolderUnitsResult,
  type StockHolderBreakdownRow,
} from "@/lib/api/stock";
import { useAuth } from "@/lib/auth/auth-context";
import { filterValue, useListFilters } from "@/lib/hooks/use-list-filters";
import type { AppRole } from "@/types";

const PAGE_SIZE = 25;

function formatHeldSince(iso: string) {
  try {
    return new Date(iso).toLocaleDateString(undefined, {
      dateStyle: "medium",
    });
  } catch {
    return iso;
  }
}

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
  const [selected, setSelected] = useState<StockHolderBreakdownRow | null>(
    null,
  );
  const [detail, setDetail] = useState<HolderUnitsResult | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailError, setDetailError] = useState<string | null>(null);

  const { filters, applied, key, setFilters, setPage } = useListFilters({
    search: "",
    role: "all",
    district: "all",
  });

  const {
    filters: detailFilters,
    applied: detailApplied,
    key: detailKey,
    setFilters: setDetailFilters,
    setPage: setDetailPage,
  } = useListFilters({
    search: "",
    typeKey: "all",
    status: "all",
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

  const loadDetail = useCallback(async () => {
    if (!selected) return;
    setDetailLoading(true);
    setDetailError(null);
    try {
      const status =
        detailApplied.status === "with_holder" ||
        detailApplied.status === "in_transit"
          ? detailApplied.status
          : ("all_unsold" as const);
      const data = await getHolderUnits(selected.holder.id, {
        page: detailApplied.page,
        pageSize: PAGE_SIZE,
        search: detailApplied.search.trim() || undefined,
        typeKey: filterValue(detailApplied.typeKey),
        status,
      });
      setDetail(data);
    } catch (err) {
      setDetailError(
        err instanceof Error ? err.message : "Could not load devices",
      );
      setDetail(null);
    } finally {
      setDetailLoading(false);
    }
  }, [selected, detailApplied]);

  useEffect(() => {
    if (selected) void loadDetail();
  }, [selected, loadDetail, detailKey]);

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
            <p className="text-sm font-medium">{row.holder.name}</p>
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
          <Button
            type="button"
            size="sm"
            variant="secondary"
            onClick={() => {
              setSelected(row);
              setDetail(null);
              setDetailFilters({
                search: "",
                typeKey: "all",
                status: "all",
              });
            }}
          >
            Open
          </Button>
        ),
      },
    );

    return base;
  }, [typeKeys, setDetailFilters]);

  const detailTypeOptions = useMemo(() => {
    if (!selected?.byType?.length) return [];
    return selected.byType.map((t) => ({
      value: t.typeKey,
      label: t.typeLabel,
    }));
  }, [selected]);

  const detailColumns = useMemo((): DataTableColumn<HolderUnitRow>[] => {
    return [
      {
        id: "serial",
        header: "Serial",
        cell: (row) => (
          <span className="font-mono text-sm">{row.serial}</span>
        ),
      },
      {
        id: "type",
        header: "Type",
        cell: (row) => (
          <div>
            <p className="text-sm">{row.type.label}</p>
            {row.attributeLabel ? (
              <p className="text-xs text-muted-foreground">{row.attributeLabel}</p>
            ) : null}
          </div>
        ),
      },
      {
        id: "status",
        header: "Status",
        cell: (row) => (
          <StatusBadge
            tone={stockStatusTone(row.status)}
            label={stockStatusLabel(row.status)}
          />
        ),
      },
      {
        id: "heldSince",
        header: "Held since",
        cell: (row) => formatHeldSince(row.heldSince),
      },
    ];
  }, []);

  if (!canManageStock(user)) {
    return <PermissionDenied />;
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Holders"
        description="On-hand and in-transit stock across territory coordinators and COAs."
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

      <Sheet
        open={Boolean(selected)}
        onOpenChange={(open) => {
          if (!open) {
            setSelected(null);
            setDetail(null);
          }
        }}
      >
        <SheetContent side="right" className="overflow-y-auto">
          {selected ? (
            <>
              <SheetHeader>
                <SheetTitle>{selected.holder.name}</SheetTitle>
                <SheetDescription>
                  {roleLabelFor(selected.holder.role as AppRole)}
                  {selected.holder.workingDistrict
                    ? ` · ${selected.holder.workingDistrict}`
                    : ""}
                </SheetDescription>
              </SheetHeader>

              <div className="mt-4 flex flex-wrap gap-2">
                {(selected.byType ?? []).map((t) => (
                  <button
                    key={t.typeKey}
                    type="button"
                    onClick={() =>
                      setDetailFilters({
                        typeKey:
                          detailFilters.typeKey === t.typeKey
                            ? "all"
                            : t.typeKey,
                      })
                    }
                    className={`rounded-[var(--radius-sm)] border px-2.5 py-1 text-xs transition-colors ${
                      detailFilters.typeKey === t.typeKey
                        ? "border-primary bg-primary/5 text-foreground"
                        : "border-border text-muted-foreground hover:bg-muted/40"
                    }`}
                  >
                    {t.typeLabel}{" "}
                    <span className="font-semibold tabular-nums">
                      {t.withHolder}
                    </span>
                    {t.inTransit > 0 ? (
                      <span className="ml-1 text-muted-foreground">
                        (+{t.inTransit} transit)
                      </span>
                    ) : null}
                  </button>
                ))}
              </div>

              <div className="mt-4 space-y-3">
                <Input
                  value={detailFilters.search}
                  onChange={(e) =>
                    setDetailFilters({ search: e.target.value })
                  }
                  placeholder="Search serial…"
                  className="h-9"
                />
                <div className="flex flex-wrap gap-2">
                  <FilterSelect
                    value={detailFilters.status}
                    onChange={(status) => setDetailFilters({ status })}
                    placeholder="Status"
                    allLabel="Unsold"
                    options={[
                      { value: "with_holder", label: "On hand" },
                      { value: "in_transit", label: "In transit" },
                    ]}
                    widthClass="w-[150px]"
                  />
                  {detailTypeOptions.length > 0 ? (
                    <FilterSelect
                      value={detailFilters.typeKey}
                      onChange={(typeKey) => setDetailFilters({ typeKey })}
                      placeholder="Type"
                      allLabel="All types"
                      options={detailTypeOptions}
                      widthClass="w-[160px]"
                    />
                  ) : null}
                </div>
              </div>

              <div className="mt-4 flex-1">
                {detailLoading ? (
                  <Skeleton className="h-40 w-full" />
                ) : detailError ? (
                  <ErrorState
                    title="Could not load devices"
                    description={detailError}
                  />
                ) : (
                  <DataTable
                    columns={detailColumns}
                    data={detail?.data ?? []}
                    getRowId={(row) => row.id}
                    emptyTitle="No devices"
                    emptyDescription="This holder has no matching unsold units."
                    page={detailApplied.page}
                    pageSize={PAGE_SIZE}
                    total={detail?.total ?? 0}
                    onPageChange={setDetailPage}
                  />
                )}
              </div>
            </>
          ) : null}
        </SheetContent>
      </Sheet>
    </div>
  );
}

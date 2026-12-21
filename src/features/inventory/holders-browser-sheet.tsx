"use client";

import { useMemo } from "react";
import {
  DataTable,
  type DataTableColumn,
} from "@/components/shared/data-table";
import { FilterBar } from "@/components/shared/filter-bar";
import { FilterSelect } from "@/components/shared/filter-select";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { UserProfileLink } from "@/features/users/user-profile-link";
import { roleLabelFor } from "@/lib/auth/session";
import type { StockHolderBreakdownRow } from "@/lib/api/stock";
import { useListFilters } from "@/lib/hooks/use-list-filters";
import type { AppRole } from "@/types";

const PAGE_SIZE = 10;

type SortKey =
  | "name_asc"
  | "name_desc"
  | "on_hand_desc"
  | "on_hand_asc"
  | "in_transit_desc"
  | "district_asc";

const SORT_OPTIONS: Array<{ value: SortKey; label: string }> = [
  { value: "on_hand_desc", label: "On hand (high → low)" },
  { value: "on_hand_asc", label: "On hand (low → high)" },
  { value: "in_transit_desc", label: "In transit (high → low)" },
  { value: "name_asc", label: "Name (A → Z)" },
  { value: "name_desc", label: "Name (Z → A)" },
  { value: "district_asc", label: "District (A → Z)" },
];

interface HoldersBrowserSheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  holders: StockHolderBreakdownRow[];
  selectedHolderId?: string;
  onSelectHolder: (holderId: string | null) => void;
}

export function HoldersBrowserSheet({
  open,
  onOpenChange,
  holders,
  selectedHolderId,
  onSelectHolder,
}: HoldersBrowserSheetProps) {
  const { filters, applied, setFilters, setPage } = useListFilters({
    search: "",
    role: "all",
    district: "all",
    sort: "on_hand_desc" as SortKey,
  });

  const roleOptions = useMemo(() => {
    const roles = new Set(holders.map((r) => r.holder.role));
    return [...roles].map((role) => ({
      value: role,
      label: roleLabelFor(role as AppRole),
    }));
  }, [holders]);

  const districtOptions = useMemo(() => {
    const districts = new Set(
      holders
        .map((r) => r.holder.workingDistrict?.trim())
        .filter((d): d is string => Boolean(d)),
    );
    return [...districts].sort().map((d) => ({ value: d, label: d }));
  }, [holders]);

  const filteredSorted = useMemo(() => {
    const q = applied.search.trim().toLowerCase();
    const rows = holders.filter((row) => {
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

    const sort = (applied.sort || "on_hand_desc") as SortKey;
    rows.sort((a, b) => {
      switch (sort) {
        case "name_desc":
          return b.holder.name.localeCompare(a.holder.name);
        case "on_hand_desc":
          return b.total - a.total || a.holder.name.localeCompare(b.holder.name);
        case "on_hand_asc":
          return a.total - b.total || a.holder.name.localeCompare(b.holder.name);
        case "in_transit_desc": {
          const ai = a.byStatus.in_transit ?? 0;
          const bi = b.byStatus.in_transit ?? 0;
          return bi - ai || a.holder.name.localeCompare(b.holder.name);
        }
        case "district_asc": {
          const ad = a.holder.workingDistrict ?? "";
          const bd = b.holder.workingDistrict ?? "";
          return ad.localeCompare(bd) || a.holder.name.localeCompare(b.holder.name);
        }
        case "name_asc":
        default:
          return a.holder.name.localeCompare(b.holder.name);
      }
    });
    return rows;
  }, [holders, applied]);

  const page = applied.page;
  const total = filteredSorted.length;
  const pageRows = useMemo(() => {
    const start = (page - 1) * PAGE_SIZE;
    return filteredSorted.slice(start, start + PAGE_SIZE);
  }, [filteredSorted, page]);

  const columns = useMemo((): DataTableColumn<StockHolderBreakdownRow>[] => {
    return [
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
            <p className="text-xs text-muted-foreground">
              {roleLabelFor(row.holder.role as AppRole)}
              {row.holder.workingDistrict
                ? ` · ${row.holder.workingDistrict}`
                : ""}
            </p>
          </div>
        ),
      },
      {
        id: "onHand",
        header: "On hand",
        align: "right",
        cell: (row) => (
          <span className="font-semibold tabular-nums">{row.total}</span>
        ),
      },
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
        id: "types",
        header: "By type",
        cell: (row) =>
          row.byType?.length ? (
            <p className="text-xs text-muted-foreground">
              {row.byType
                .filter((t) => t.withHolder > 0)
                .map((t) => `${t.typeLabel} ${t.withHolder}`)
                .join(" · ") || "—"}
            </p>
          ) : (
            <span className="text-muted-foreground">—</span>
          ),
      },
      {
        id: "action",
        header: "",
        align: "right",
        cell: (row) => {
          const active = selectedHolderId === row.holder.id;
          return (
            <Button
              type="button"
              size="sm"
              variant={active ? "default" : "secondary"}
              onClick={() => {
                onSelectHolder(active ? null : row.holder.id);
                onOpenChange(false);
              }}
            >
              {active ? "Clear" : "Filter"}
            </Button>
          );
        },
      },
    ];
  }, [selectedHolderId, onSelectHolder, onOpenChange]);

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="right" className="overflow-y-auto p-0">
        <div className="sticky top-0 z-10 border-b border-border bg-surface px-6 pb-4 pt-6">
          <SheetHeader className="pr-8">
            <SheetTitle>All holders</SheetTitle>
            <SheetDescription>
              Search, filter, and sort field holders, then filter the stock list.
            </SheetDescription>
          </SheetHeader>
          <div className="mt-4">
            <FilterBar
              searchValue={filters.search}
              onSearchChange={(search) => setFilters({ search })}
              searchPlaceholder="Search name, email, district…"
              filters={
                <>
                  <FilterSelect
                    value={filters.role}
                    onChange={(role) => setFilters({ role })}
                    placeholder="Role"
                    allLabel="All roles"
                    options={roleOptions}
                    widthClass="w-[150px]"
                  />
                  <FilterSelect
                    value={filters.district}
                    onChange={(district) => setFilters({ district })}
                    placeholder="District"
                    allLabel="All districts"
                    options={districtOptions}
                    widthClass="w-[150px]"
                  />
                  <Select
                    value={filters.sort}
                    onValueChange={(sort) =>
                      setFilters({ sort: sort as SortKey })
                    }
                  >
                    <SelectTrigger className="w-[200px]">
                      <SelectValue placeholder="Sort" />
                    </SelectTrigger>
                    <SelectContent>
                      {SORT_OPTIONS.map((option) => (
                        <SelectItem key={option.value} value={option.value}>
                          {option.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </>
              }
            />
          </div>
        </div>

        <div className="px-6 py-4">
          <p className="mb-3 text-xs text-muted-foreground">
            {total.toLocaleString()} holder{total === 1 ? "" : "s"}
            {selectedHolderId ? " · stock list filtered" : ""}
          </p>
          <DataTable
            columns={columns}
            data={pageRows}
            getRowId={(row) => row.holder.id}
            emptyTitle="No holders match"
            emptyDescription="Try clearing search or filters."
            page={page}
            pageSize={PAGE_SIZE}
            total={total}
            onPageChange={setPage}
          />
        </div>
      </SheetContent>
    </Sheet>
  );
}

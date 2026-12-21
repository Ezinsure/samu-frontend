"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import { Download } from "lucide-react";
import { toast } from "sonner";
import {
  DataTable,
  type DataTableColumn,
} from "@/components/shared/data-table";
import { DocumentViewer } from "@/components/shared/document-viewer";
import { ErrorState } from "@/components/shared/error-state";
import { FilterBar } from "@/components/shared/filter-bar";
import { FilterSelect } from "@/components/shared/filter-select";
import { PageHeader } from "@/components/shared/page-header";
import { PermissionDenied } from "@/components/shared/permission-denied";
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
import { UserProfileLink } from "@/features/users/user-profile-link";
import { roleLabelFor } from "@/lib/auth/session";
import {
  getCoaEvidenceFileUrl,
  getCoaGpsPhotoUrl,
} from "@/lib/api/coa-performance";
import {
  canManageStock,
  downloadStockSalesCsv,
  getHolderBreakdown,
  getStockSalesReport,
  getStockTypes,
  type StockHolderBreakdownRow,
  type StockItemType,
  type StockSaleRow,
  type StockSalesReport,
} from "@/lib/api/stock";
import { useAuth } from "@/lib/auth/auth-context";
import { currentMonthDateRange } from "@/lib/format/date-range";
import { filterValue, useListFilters } from "@/lib/hooks/use-list-filters";
import type { AppRole } from "@/types";

const PAGE_SIZE = 25;
const MONTH_TO_DATE = currentMonthDateRange();

function formatSoldAt(iso: string) {
  try {
    return new Date(iso).toLocaleString(undefined, {
      dateStyle: "medium",
      timeStyle: "short",
    });
  } catch {
    return iso;
  }
}

export default function InventorySoldPage() {
  const { user } = useAuth();
  const searchParams = useSearchParams();
  const [types, setTypes] = useState<StockItemType[]>([]);
  const [holders, setHolders] = useState<StockHolderBreakdownRow[]>([]);
  const [report, setReport] = useState<StockSalesReport | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selected, setSelected] = useState<StockSaleRow | null>(null);
  const [viewingEvidenceFileId, setViewingEvidenceFileId] = useState<
    string | null
  >(null);
  const [viewingGpsClientId, setViewingGpsClientId] = useState<string | null>(
    null,
  );
  const [exporting, setExporting] = useState(false);

  const { filters, applied, key, setFilters, setPage } = useListFilters({
    search: "",
    typeKey: "all",
    holderUserId: searchParams.get("holderUserId") || "all",
    from: MONTH_TO_DATE.from,
    to: MONTH_TO_DATE.to,
  });

  const loadMeta = useCallback(async () => {
    try {
      const [typeRows, holderRows] = await Promise.all([
        getStockTypes({ includeDisabled: true }),
        getHolderBreakdown(),
      ]);
      setTypes(typeRows);
      setHolders(holderRows);
    } catch {
      /* filters still usable without meta */
    }
  }, []);

  const loadReport = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await getStockSalesReport({
        from: applied.from,
        to: applied.to,
        typeKey: filterValue(applied.typeKey),
        holderUserId: filterValue(applied.holderUserId),
        search: applied.search.trim() || undefined,
        page: applied.page,
        pageSize: PAGE_SIZE,
      });
      setReport(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load sales");
      setReport(null);
    } finally {
      setLoading(false);
    }
  }, [applied]);

  useEffect(() => {
    if (canManageStock(user)) void loadMeta();
  }, [user, loadMeta]);

  useEffect(() => {
    if (canManageStock(user)) void loadReport();
  }, [user, loadReport, key]);

  const typeOptions = useMemo(
    () =>
      types
        .filter((t) => t.enabled || t.unitCount > 0)
        .map((t) => ({ value: t.key, label: t.label })),
    [types],
  );

  const sellerOptions = useMemo(
    () =>
      holders.map((h) => ({
        value: h.holder.id,
        label: `${h.holder.name} (${roleLabelFor(h.holder.role as AppRole)})`,
      })),
    [holders],
  );

  const columns = useMemo((): DataTableColumn<StockSaleRow>[] => {
    return [
      {
        id: "soldAt",
        header: "Sold",
        cell: (row) => (
          <span className="whitespace-nowrap text-sm">
            {formatSoldAt(row.soldAt)}
          </span>
        ),
      },
      {
        id: "type",
        header: "Type",
        cell: (row) => (
          <div>
            <p className="text-sm font-medium">{row.type.label}</p>
            {row.attributeLabel ? (
              <p className="text-xs text-muted-foreground">{row.attributeLabel}</p>
            ) : null}
            {row.source && row.source !== "stock" ? (
              <p className="text-xs text-amber-700 dark:text-amber-400">
                {row.source === "commercial_sale"
                  ? "Commercial sale (no stock serial)"
                  : "Legacy file evidence"}
              </p>
            ) : null}
          </div>
        ),
      },
      {
        id: "serial",
        header: "Serial",
        cell: (row) =>
          row.serial && row.serial !== "—" ? (
            <span className="font-mono text-sm">{row.serial}</span>
          ) : (
            <span className="text-sm text-muted-foreground">—</span>
          ),
      },
      {
        id: "seller",
        header: "Seller",
        cell: (row) =>
          row.seller ? (
            <div>
              <UserProfileLink
                userId={row.seller.id}
                name={row.seller.name}
                className="text-sm"
              />
              <p className="text-xs text-muted-foreground">
                {roleLabelFor(row.seller.role as AppRole)}
              </p>
            </div>
          ) : (
            <span className="text-muted-foreground">—</span>
          ),
      },
      {
        id: "client",
        header: "Client",
        cell: (row) =>
          row.client ? (
            <div>
              <p className="text-sm">{row.client.fullName}</p>
              {row.client.simNumber ? (
                <p className="text-xs text-muted-foreground">
                  SIM {row.client.simNumber}
                </p>
              ) : row.client.phone ? (
                <p className="text-xs text-muted-foreground">{row.client.phone}</p>
              ) : null}
            </div>
          ) : (
            <span className="text-muted-foreground">—</span>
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
            onClick={() => setSelected(row)}
          >
            Open
          </Button>
        ),
      },
    ];
  }, []);

  async function onExport() {
    setExporting(true);
    try {
      await downloadStockSalesCsv({
        from: applied.from,
        to: applied.to,
        typeKey: filterValue(applied.typeKey),
        holderUserId: filterValue(applied.holderUserId),
        search: applied.search.trim() || undefined,
      });
      toast.success("CSV downloaded");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Export failed");
    } finally {
      setExporting(false);
    }
  }

  if (!canManageStock(user)) {
    return <PermissionDenied />;
  }

  const summary = report?.summary;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Sold stock"
        description="Units consumed from holder stock in the selected date range."
        actions={
          <Button
            type="button"
            variant="secondary"
            size="sm"
            disabled={exporting || loading}
            onClick={() => void onExport()}
          >
            <Download className="h-4 w-4" />
            Export CSV
          </Button>
        }
      />
      <InventorySubnav />

      <FilterBar
        searchValue={filters.search}
        onSearchChange={(search) => setFilters({ search })}
        searchPlaceholder="Search serial, brand, or model…"
        filters={
          <>
            <label className="space-y-1 text-xs text-muted-foreground">
              From
              <Input
                type="date"
                value={filters.from}
                onChange={(e) => setFilters({ from: e.target.value })}
                className="h-9 w-[150px]"
              />
            </label>
            <label className="space-y-1 text-xs text-muted-foreground">
              To
              <Input
                type="date"
                value={filters.to}
                onChange={(e) => setFilters({ to: e.target.value })}
                className="h-9 w-[150px]"
              />
            </label>
            <FilterSelect
              value={filters.typeKey}
              onChange={(typeKey) => setFilters({ typeKey })}
              placeholder="Type"
              allLabel="All types"
              options={typeOptions}
              widthClass="w-[180px]"
            />
            <FilterSelect
              value={filters.holderUserId}
              onChange={(holderUserId) => setFilters({ holderUserId })}
              placeholder="Seller"
              allLabel="All sellers"
              options={sellerOptions}
              widthClass="w-[220px]"
            />
          </>
        }
      />

      {summary ? (
        <div className="space-y-2">
          <div className="flex flex-wrap gap-2">
            <span className="rounded-[var(--radius-sm)] border border-border bg-muted/40 px-3 py-1.5 text-sm">
              Total <strong className="font-semibold">{summary.total}</strong>
            </span>
            {summary.bySource ? (
              <>
                <span className="rounded-[var(--radius-sm)] border border-border bg-surface px-3 py-1.5 text-sm">
                  Serial stock{" "}
                  <strong className="font-semibold">{summary.bySource.stock}</strong>
                </span>
                <span className="rounded-[var(--radius-sm)] border border-border bg-surface px-3 py-1.5 text-sm">
                  Non-serialized{" "}
                  <strong className="font-semibold">
                    {summary.nonSerialized ?? 0}
                  </strong>
                  <span className="text-xs text-muted-foreground">
                    {" "}
                    (commercial {summary.bySource.commercial_sale} · legacy{" "}
                    {summary.bySource.legacy_evidence})
                  </span>
                </span>
              </>
            ) : null}
            {summary.byType.map((row) => (
              <button
                key={row.typeKey}
                type="button"
                className="rounded-[var(--radius-sm)] border border-border bg-surface px-3 py-1.5 text-sm transition-colors hover:bg-muted/50"
                onClick={() => setFilters({ typeKey: row.typeKey })}
              >
                {row.typeLabel}{" "}
                <strong className="font-semibold">{row.count}</strong>
              </button>
            ))}
          </div>
          {summary.bySmartphoneModel.length > 0 ? (
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs text-muted-foreground">Phones</span>
              {summary.bySmartphoneModel.map((row) => (
                <span
                  key={row.model}
                  className="rounded-[var(--radius-sm)] border border-border bg-muted/20 px-2.5 py-1 text-xs"
                >
                  {row.model}{" "}
                  <strong className="font-semibold">{row.count}</strong>
                </span>
              ))}
            </div>
          ) : null}
        </div>
      ) : null}

      {loading ? (
        <div className="space-y-2">
          <Skeleton className="h-10 w-full" />
          <Skeleton className="h-48 w-full" />
        </div>
      ) : error ? (
        <ErrorState title="Could not load sales" description={error} />
      ) : (
        <DataTable
          columns={columns}
          data={report?.data ?? []}
          getRowId={(row) => row.id}
          emptyTitle="No sales in this range"
          emptyDescription="Includes stock-consumed units plus historical smartphone sales/evidence that were logged before serial linking. Try a wider date range or clear filters."
          page={applied.page}
          pageSize={PAGE_SIZE}
          total={report?.total ?? 0}
          onPageChange={setPage}
        />
      )}

      <Sheet open={Boolean(selected)} onOpenChange={(open) => !open && setSelected(null)}>
        <SheetContent side="right" className="overflow-y-auto">
          {selected ? (
            <>
              <SheetHeader>
                <SheetTitle>{selected.type.label}</SheetTitle>
                <SheetDescription>
                  Sold {formatSoldAt(selected.soldAt)}
                </SheetDescription>
              </SheetHeader>
              <div className="mt-6 space-y-4 text-sm">
                <DetailRow
                  label="Serial"
                  value={
                    selected.serial && selected.serial !== "—"
                      ? selected.serial
                      : "Not linked to stock"
                  }
                  mono={Boolean(selected.serial && selected.serial !== "—")}
                />
                {selected.source && selected.source !== "stock" ? (
                  <DetailRow
                    label="Record source"
                    value={
                      selected.source === "commercial_sale"
                        ? "Commercial sale (no stock serial)"
                        : "Legacy COA file evidence"
                    }
                  />
                ) : null}
                {selected.brand ? (
                  <DetailRow label="Brand" value={selected.brand} />
                ) : null}
                {selected.model ? (
                  <DetailRow label="Model" value={selected.model} />
                ) : null}
                {selected.attributeLabel && !selected.brand && !selected.model ? (
                  <DetailRow label="Attributes" value={selected.attributeLabel} />
                ) : null}
                <DetailRow
                  label="Seller"
                  value={
                    selected.seller
                      ? `${selected.seller.name} · ${roleLabelFor(selected.seller.role as AppRole)}`
                      : "—"
                  }
                />
                {selected.seller?.email ? (
                  <DetailRow label="Seller email" value={selected.seller.email} />
                ) : null}
                <DetailRow
                  label="Client"
                  value={selected.client?.fullName ?? "—"}
                />
                {selected.client?.phone ? (
                  <DetailRow label="Client phone" value={selected.client.phone} />
                ) : null}
                {selected.client?.simNumber ? (
                  <DetailRow
                    label="SIM"
                    value={selected.client.simNumber}
                    mono
                  />
                ) : null}
                {selected.client?.gpsLat != null &&
                selected.client?.gpsLng != null ? (
                  <DetailRow
                    label="GPS"
                    value={`${selected.client.gpsLat.toFixed(5)}, ${selected.client.gpsLng.toFixed(5)}`}
                    mono
                  />
                ) : null}
                {selected.note ? (
                  <DetailRow label="Note" value={selected.note} />
                ) : null}
                {selected.refType && selected.refId ? (
                  <DetailRow
                    label="Reference"
                    value={`${selected.refType} · ${selected.refId}`}
                  />
                ) : null}
                {selected.client?.hasGpsPhoto ? (
                  <div>
                    <p className="text-xs text-muted-foreground">GPS photo</p>
                    <Button
                      type="button"
                      size="sm"
                      variant="secondary"
                      className="mt-1"
                      onClick={() => {
                        setViewingEvidenceFileId(null);
                        setViewingGpsClientId(selected.client!.id);
                      }}
                    >
                      Open GPS photo
                    </Button>
                  </div>
                ) : null}
                {(selected.client?.evidenceFiles?.length
                  ? selected.client.evidenceFiles
                  : selected.evidenceFileId
                    ? [
                        {
                          id: selected.evidenceFileId,
                          originalName: "Proof file",
                          contentType: "application/octet-stream",
                        },
                      ]
                    : []
                ).map((file) => (
                  <div key={file.id}>
                    <p className="text-xs text-muted-foreground">
                      {file.originalName}
                    </p>
                    <Button
                      type="button"
                      size="sm"
                      variant="secondary"
                      className="mt-1"
                      onClick={() => {
                        setViewingGpsClientId(null);
                        setViewingEvidenceFileId(file.id);
                      }}
                    >
                      Open document
                    </Button>
                  </div>
                ))}
              </div>
            </>
          ) : null}
        </SheetContent>
      </Sheet>

      <DocumentViewer
        open={Boolean(viewingEvidenceFileId || viewingGpsClientId)}
        onOpenChange={(open) => {
          if (!open) {
            setViewingEvidenceFileId(null);
            setViewingGpsClientId(null);
          }
        }}
        loadSource={
          viewingEvidenceFileId
            ? () => getCoaEvidenceFileUrl(viewingEvidenceFileId)
            : viewingGpsClientId
              ? async () => {
                  const data = await getCoaGpsPhotoUrl(viewingGpsClientId);
                  return {
                    url: data.url,
                    originalName: "GPS photo",
                    contentType: "image/jpeg",
                  };
                }
              : undefined
        }
      />
    </div>
  );
}

function DetailRow({
  label,
  value,
  mono,
}: {
  label: string;
  value: string;
  mono?: boolean;
}) {
  return (
    <div>
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className={mono ? "font-mono text-sm" : "text-sm"}>{value}</p>
    </div>
  );
}

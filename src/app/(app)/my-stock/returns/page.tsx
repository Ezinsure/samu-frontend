"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Plus } from "lucide-react";
import { PageHeader } from "@/components/shared/page-header";
import { PermissionDenied } from "@/components/shared/permission-denied";
import { StatusBadge } from "@/components/shared/status-badge";
import { Button } from "@/components/ui/button";
import { CreateReturnDialog } from "@/features/inventory/create-return-dialog";
import { CoapListTable } from "@/features/coap/coap-list-table";
import type { DataTableColumn } from "@/components/shared/data-table";
import {
  canUseMyStock,
  formatTransferContents,
  getStockTransfers,
  isQuantityTransfer,
  returnReasonLabel,
  transferStatusLabel,
  transferStatusTone,
  type StockTransfer,
} from "@/lib/api/stock";
import { useAuth } from "@/lib/auth/auth-context";
import { useListFilters } from "@/lib/hooks/use-list-filters";
import { useUserData } from "@/lib/hooks/use-user-data";

const PAGE_SIZE = 20;

export default function MyStockReturnsPage() {
  const { user } = useAuth();
  const router = useRouter();
  const searchParams = useSearchParams();
  const [createOpen, setCreateOpen] = useState(false);
  const [defaultMode, setDefaultMode] = useState<"serials" | "quantity">(
    "quantity",
  );
  const [defaultTypeKey, setDefaultTypeKey] = useState<string | undefined>();
  const { filters, applied, key, setPage } = useListFilters({
    search: "",
  });

  useEffect(() => {
    const mode = searchParams.get("mode");
    const type = searchParams.get("type")?.trim() || undefined;
    if (mode === "quantity" || type) {
      setDefaultMode("quantity");
      setDefaultTypeKey(type);
      setCreateOpen(true);
      router.replace("/my-stock/returns", { scroll: false });
    }
  }, [searchParams, router]);

  const columns: DataTableColumn<StockTransfer>[] = [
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
      id: "rev",
      header: "Rev",
      cell: (row) =>
        isQuantityTransfer(row) ? "—" : String(row.revision),
    },
    {
      id: "actions",
      header: "",
      cell: (row) => (
        <Button asChild variant="ghost" size="sm">
          <Link href={`/my-stock/returns/${row.id}`}>Open</Link>
        </Button>
      ),
    },
  ];

  const state = useUserData(
    () =>
      getStockTransfers({
        page: applied.page,
        pageSize: PAGE_SIZE,
        kind: "return",
        mine: true,
      }),
    `my-returns:${key}`,
  );

  if (user && !canUseMyStock(user)) return <PermissionDenied />;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Return to office"
        description="Return unused SIMs by quantity or serialized devices by serial. Stock moves to warehouse only after the office confirms receipt."
        actions={
          <Button
            type="button"
            onClick={() => {
              setDefaultMode("quantity");
              setDefaultTypeKey(undefined);
              setCreateOpen(true);
            }}
          >
            <Plus className="h-4 w-4" />
            New return
          </Button>
        }
      />

      <CoapListTable
        state={state}
        columns={columns}
        page={filters.page}
        pageSize={PAGE_SIZE}
        onPageChange={setPage}
        emptyTitle="No return applications"
        emptyDescription="Return SIMs by count, or create a serialized return for routers and phones."
      />

      <CreateReturnDialog
        open={createOpen}
        onOpenChange={setCreateOpen}
        defaultMode={defaultMode}
        defaultTypeKey={defaultTypeKey}
        onCreated={(id) => {
          state.reload();
          router.push(`/my-stock/returns/${id}`);
        }}
      />
    </div>
  );
}

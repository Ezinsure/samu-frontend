"use client";

import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { ErrorState } from "@/components/shared/error-state";
import { PageHeader } from "@/components/shared/page-header";
import { PermissionDenied } from "@/components/shared/permission-denied";
import { StatusBadge } from "@/components/shared/status-badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import {
  canUseMyStock,
  formatTransferContents,
  getStockTransfers,
  isQuantityTransfer,
  transferStatusLabel,
  transferStatusTone,
  type StockTransfer,
} from "@/lib/api/stock";
import { useAuth } from "@/lib/auth/auth-context";
import { useListFilters } from "@/lib/hooks/use-list-filters";
import { useUserData } from "@/lib/hooks/use-user-data";

const PAGE_SIZE = 20;

function batchKindLabel(transfer: StockTransfer): string {
  return isQuantityTransfer(transfer)
    ? "Quantity (no serials)"
    : "Serialized devices";
}

function batchPreview(transfer: StockTransfer): string {
  if (isQuantityTransfer(transfer)) {
    return "Confirm the count when you open this batch. Serials are entered at sale/activation.";
  }
  const serials = transfer.items.map((item) => item.serial).filter(Boolean);
  if (serials.length === 0) {
    return `${transfer.itemCount} device${transfer.itemCount === 1 ? "" : "s"} — open to confirm each serial.`;
  }
  const shown = serials.slice(0, 8);
  const more = serials.length - shown.length;
  return shown.join(", ") + (more > 0 ? ` · +${more} more` : "");
}

export default function MyStockIncomingPage() {
  const { user } = useAuth();
  const { filters, applied, key, setPage } = useListFilters({
    search: "",
  });

  const state = useUserData(
    () =>
      getStockTransfers({
        page: applied.page,
        pageSize: PAGE_SIZE,
        kind: "assignment",
        status: "pending",
        direction: "incoming",
      }),
    `my-incoming:${key}`,
  );

  if (user && !canUseMyStock(user)) return <PermissionDenied />;

  const rows = state.data?.data ?? [];
  const totalPages = Math.max(1, state.data?.totalPages ?? 1);
  const total = state.data?.total ?? rows.length;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Incoming assignments"
        description="Every pending batch assigned to you. Open one to accept, decline, or flag devices — then come back here for any remaining batches."
        actions={
          <Button asChild variant="secondary">
            <Link href="/my-stock">
              <ArrowLeft className="h-4 w-4" />
              Back to my stock
            </Link>
          </Button>
        }
      />

      {state.error ? (
        <ErrorState
          title="Could not load incoming assignments"
          description={state.error}
          onRetry={() => state.reload()}
        />
      ) : state.loading && rows.length === 0 ? (
        <div className="space-y-3">
          {Array.from({ length: 3 }).map((_, i) => (
            <Skeleton key={i} className="h-28 w-full" />
          ))}
        </div>
      ) : rows.length === 0 ? (
        <Card>
          <CardContent className="space-y-2 p-6 text-sm">
            <p className="font-medium">No incoming assignments</p>
            <p className="text-muted-foreground">
              When an admin assigns SIMs or devices to you, each batch appears
              here until you review it.
            </p>
            <Button asChild variant="secondary" size="sm" className="mt-2 w-fit">
              <Link href="/my-stock">Back to my stock</Link>
            </Button>
          </CardContent>
        </Card>
      ) : (
        <>
          <p className="text-sm text-muted-foreground">
            {total} pending batch{total === 1 ? "" : "es"}
          </p>
          <div className="space-y-3">
            {rows.map((transfer) => (
              <Card key={transfer.id}>
                <CardContent className="flex flex-col gap-3 p-4 sm:flex-row sm:items-start sm:justify-between sm:p-5">
                  <div className="space-y-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="text-base font-semibold">
                        {formatTransferContents(transfer)}
                      </p>
                      <StatusBadge
                        label={transferStatusLabel(transfer.status)}
                        tone={transferStatusTone(transfer.status)}
                      />
                    </div>
                    <p className="text-sm text-muted-foreground">
                      From {transfer.fromUser?.name ?? transfer.createdBy.name} · {batchKindLabel(transfer)}{" "}
                      · Assigned {new Date(transfer.createdAt).toLocaleString()}
                    </p>
                    <p className="max-w-2xl font-mono text-xs text-muted-foreground">
                      {batchPreview(transfer)}
                    </p>
                    {transfer.note ? (
                      <p className="text-xs text-muted-foreground">
                        Note: {transfer.note}
                      </p>
                    ) : null}
                  </div>
                  <Button asChild className="w-fit shrink-0">
                    <Link href={`/my-stock/incoming/${transfer.id}`}>
                      Review batch
                    </Link>
                  </Button>
                </CardContent>
              </Card>
            ))}
          </div>

          {totalPages > 1 ? (
            <div className="flex items-center justify-between gap-2">
              <Button
                type="button"
                size="sm"
                variant="secondary"
                disabled={filters.page <= 1 || state.loading}
                onClick={() => setPage(Math.max(1, filters.page - 1))}
              >
                Previous
              </Button>
              <span className="text-xs tabular-nums text-muted-foreground">
                Page {filters.page} of {totalPages}
              </span>
              <Button
                type="button"
                size="sm"
                variant="secondary"
                disabled={filters.page >= totalPages || state.loading}
                onClick={() => setPage(filters.page + 1)}
              >
                Next
              </Button>
            </div>
          ) : null}
        </>
      )}
    </div>
  );
}

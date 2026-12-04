"use client";

import Link from "next/link";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import type { StockQuantityBalanceRow } from "@/lib/api/stock";

interface QuantityStockPanelProps {
  rows: StockQuantityBalanceRow[];
  /** Compact note for COA/TC vs admin wording. */
  audience?: "holder" | "admin";
}

/**
 * Quantity-tracked stock (e.g. SIMs) has no serial rows until sale.
 * This panel is the primary place holders see those balances.
 */
export function QuantityStockPanel({
  rows,
  audience = "holder",
}: QuantityStockPanelProps) {
  if (rows.length === 0) return null;

  return (
    <div className="space-y-3">
      <div>
        <h2 className="text-sm font-semibold">Quantity stock</h2>
        <p className="text-xs text-muted-foreground">
          {audience === "holder"
            ? "These items are held as a count (no serial list). Enter the serial when you sell or activate for a customer. Unused SIMs return by quantity."
            : "Quantity pools without individual serials until sale or activation."}
        </p>
      </div>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {rows.map((row) => (
          <Card
            key={row.type.id}
            className="border-info/30 bg-info-bg/40 shadow-none"
          >
            <CardContent className="flex flex-col gap-3 p-4 sm:p-5">
              <div className="flex flex-col gap-1">
                <p className="text-xs font-medium uppercase tracking-wide text-info">
                  {row.type.label}
                </p>
                <p className="text-3xl font-semibold tabular-nums text-foreground">
                  {row.quantity.toLocaleString()}
                </p>
                <p className="text-xs text-muted-foreground">
                  on hand · serials captured at sale
                </p>
              </div>
              {audience === "holder" && row.quantity > 0 ? (
                <Button asChild variant="secondary" size="sm" className="w-fit">
                  <Link
                    href={`/my-stock/returns?mode=quantity&type=${encodeURIComponent(row.type.key)}`}
                  >
                    Return SIMs
                  </Link>
                </Button>
              ) : null}
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}

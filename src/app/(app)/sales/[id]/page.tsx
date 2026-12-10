"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { DetailRow } from "@/components/shared/detail-row";
import { PageHeader } from "@/components/shared/page-header";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { RecordGate } from "@/features/coap/record-states";
import { getSaleById } from "@/lib/api";
import { serviceLineLabel } from "@/lib/coap/catalog";
import { useUserData } from "@/lib/hooks/use-user-data";

function evidenceBits(data: Record<string, unknown> | undefined): string[] {
  if (!data) return [];
  const bits: string[] = [];
  if (typeof data.fullName === "string" && data.fullName) {
    bits.push(data.fullName);
  }
  if (typeof data.phone === "string" && data.phone) {
    bits.push(`Client ${data.phone}`);
  }
  const nested =
    data.data && typeof data.data === "object" && !Array.isArray(data.data)
      ? (data.data as Record<string, unknown>)
      : undefined;
  if (
    typeof nested?.fourGServiceNumber === "string" &&
    nested.fourGServiceNumber
  ) {
    bits.push(`4G ${nested.fourGServiceNumber}`);
  }
  if (typeof data.simNumber === "string" && data.simNumber) {
    bits.push(`Serial ${data.simNumber}`);
  }
  if (typeof nested?.routerSerial === "string" && nested.routerSerial) {
    bits.push(`Router ${nested.routerSerial}`);
  }
  if (
    typeof nested?.smartphoneSerial === "string" &&
    nested.smartphoneSerial
  ) {
    bits.push(`Phone ${nested.smartphoneSerial}`);
  }
  if (typeof nested?.speed === "string" && nested.speed) {
    bits.push(nested.speed);
  }
  if (typeof nested?.district === "string" && nested.district) {
    bits.push(nested.district);
  }
  return bits;
}

function docLabels(data: Record<string, unknown> | undefined): string[] {
  if (!data) return [];
  const nested =
    data.data && typeof data.data === "object" && !Array.isArray(data.data)
      ? (data.data as Record<string, unknown>)
      : data;
  const labels: string[] = [];
  for (const [key, meta] of Object.entries(nested)) {
    if (
      meta &&
      typeof meta === "object" &&
      "storageKey" in meta &&
      typeof (meta as { storageKey: unknown }).storageKey === "string"
    ) {
      const originalName = (meta as { originalName?: unknown }).originalName;
      const name = typeof originalName === "string" ? originalName : key;
      labels.push(name);
    }
  }
  return labels;
}

export default function SaleDetailPage() {
  const { id } = useParams<{ id: string }>();
  const state = useUserData(() => getSaleById(id), `sale:${id}`);

  return (
    <RecordGate state={state} notFoundTitle="Sale not found" backHref="/sales">
      {(sale) => {
        const evidence = sale.evidenceData;
        const bits = evidenceBits(evidence);
        const docs = docLabels(evidence);
        return (
          <div className="space-y-6">
            <PageHeader
              title={sale.productName}
              description={`${serviceLineLabel(sale.serviceLine)} · ${new Date(sale.soldAt).toLocaleDateString()}`}
              actions={
                <Button asChild variant="secondary">
                  <Link href="/sales">All sales</Link>
                </Button>
              }
            />
            <Card>
              <CardHeader>
                <CardTitle>Sale summary</CardTitle>
              </CardHeader>
              <CardContent className="grid gap-3 text-sm sm:grid-cols-2">
                <DetailRow label="Customer" value={sale.customerName} />
                <DetailRow label="Phone" value={sale.customerPhone} />
                <DetailRow label="Quantity" value={String(sale.quantity)} />
                <DetailRow
                  label="Amount"
                  value={`${sale.amountRwf.toLocaleString()} RWF`}
                />
                <DetailRow label="Coordinator" value={sale.tcName} />
                <DetailRow
                  label="Location"
                  value={`${sale.geo.district} · ${sale.geo.sector}`}
                />
                {sale.variantKey ? (
                  <DetailRow label="Activation type" value={sale.variantKey} />
                ) : null}
                {sale.depositRwf != null ? (
                  <DetailRow
                    label="Deposit"
                    value={`${sale.depositRwf.toLocaleString()} RWF`}
                  />
                ) : null}
                {sale.installmentMonths != null ? (
                  <DetailRow
                    label="Installments"
                    value={`${sale.installmentMonths} months`}
                  />
                ) : null}
                {sale.notes ? (
                  <DetailRow label="Notes" value={sale.notes} />
                ) : null}
                {sale.simStockUnitId ? (
                  <DetailRow
                    label="SIM stock unit"
                    value={sale.simStockUnitId}
                  />
                ) : null}
                {sale.routerStockUnitId ? (
                  <DetailRow
                    label="Router stock unit"
                    value={sale.routerStockUnitId}
                  />
                ) : null}
                {sale.performanceEntryId ? (
                  <DetailRow
                    label="COA performance entry"
                    value={sale.performanceEntryId}
                  />
                ) : null}
                {sale.customerReturnedAt ? (
                  <DetailRow
                    label="Customer return"
                    value={`${new Date(sale.customerReturnedAt).toLocaleString()}${
                      sale.customerReturnReason
                        ? ` · ${sale.customerReturnReason}`
                        : ""
                    }`}
                  />
                ) : null}
              </CardContent>
            </Card>

            {evidence ? (
              <Card>
                <CardHeader>
                  <CardTitle>COA evidence</CardTitle>
                </CardHeader>
                <CardContent className="space-y-3 text-sm">
                  {bits.length > 0 ? (
                    <p className="text-foreground-secondary">
                      {bits.join(" · ")}
                    </p>
                  ) : (
                    <p className="text-muted-foreground">
                      Evidence linked to this sale.
                    </p>
                  )}
                  {docs.length > 0 ? (
                    <DetailRow
                      label="Documents"
                      value={docs.join(" · ")}
                    />
                  ) : null}
                  {sale.evidenceClientId ? (
                    <p className="text-xs text-muted-foreground">
                      Visible on the COA performance evidence board for{" "}
                      {typeof evidence.metricKey === "string"
                        ? evidence.metricKey
                        : "this metric"}
                      .
                    </p>
                  ) : null}
                </CardContent>
              </Card>
            ) : null}
          </div>
        );
      }}
    </RecordGate>
  );
}

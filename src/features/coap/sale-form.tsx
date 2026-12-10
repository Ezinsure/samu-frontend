"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { FormField } from "@/components/shared/form-field";
import { OptionSelect } from "@/components/shared/option-select";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  VariantEvidenceFields,
  type VariantEvidenceFieldsHandle,
} from "@/features/coa-performance/variant-evidence-fields";
import { createSale, getCoaMetrics } from "@/lib/api";
import type { CoaMetric, CoaMetricVariant } from "@/lib/api/coa-metrics";
import {
  DEFAULT_GEO,
  SALE_PRODUCT_LABELS,
  labelsToOptions,
} from "@/lib/coap/catalog";
import type { SaleProductCategory, ServiceLine } from "@/types";
import { CoordinatorField, useCoordinatorChoice } from "./coordinator-field";
import { FormShell } from "./form-shell";
import { GeoFields, type GeoValue } from "./geo-fields";
import { ServiceSelect } from "./service-select";
import { useCoapOptions } from "./use-coap-options";

const PRODUCT_OPTIONS = labelsToOptions(SALE_PRODUCT_LABELS);
const today = () => new Date().toISOString().slice(0, 10);

/** Product category that best matches a service line (used to prefill). */
const DEFAULT_PRODUCT_BY_SERVICE: Record<ServiceLine, SaleProductCategory> = {
  irembo: "other",
  bk: "other",
  internet: "internet_4g",
  device_financing: "smartphone",
  clean_cooking: "induction_cooker",
  insurance: "insurance_policy",
};

function metricKeyForProduct(
  productCategory: SaleProductCategory,
): string | null {
  if (productCategory === "internet_4g") return "internet_subscriptions";
  if (productCategory === "smartphone") return "smartphone_installments";
  return null;
}

export interface SaleFormInitial {
  serviceLine: ServiceLine;
  customerName?: string;
  customerPhone?: string;
  geo?: GeoValue;
  leadId?: string;
  onboardingId?: string;
}

/** Create-sale form; `initial` seeds the fields (e.g. from an onboarding case). */
export function SaleForm({ initial }: { initial: SaleFormInitial }) {
  const router = useRouter();
  const options = useCoapOptions();
  const coordinator = useCoordinatorChoice(options.data?.coordinators);
  const evidenceRef = useRef<VariantEvidenceFieldsHandle>(null);

  const [serviceLine, setServiceLine] = useState<ServiceLine>(
    initial.serviceLine,
  );
  const [productCategory, setProductCategory] = useState<SaleProductCategory>(
    DEFAULT_PRODUCT_BY_SERVICE[initial.serviceLine],
  );
  const [productName, setProductName] = useState("");
  const [quantity, setQuantity] = useState("1");
  const [amountRwf, setAmountRwf] = useState("");
  const [customerName, setCustomerName] = useState(initial.customerName ?? "");
  const [customerPhone, setCustomerPhone] = useState(
    initial.customerPhone ?? "",
  );
  const [soldAt, setSoldAt] = useState(today);
  const [geo, setGeo] = useState<GeoValue>(initial.geo ?? DEFAULT_GEO);
  const [deposit, setDeposit] = useState("");
  const [installmentMonths, setInstallmentMonths] = useState("");
  const [notes, setNotes] = useState("");
  const [saving, setSaving] = useState(false);

  const [metrics, setMetrics] = useState<CoaMetric[]>([]);
  const [variantKey, setVariantKey] = useState<string>("");

  const needsEvidence =
    productCategory === "internet_4g" || productCategory === "smartphone";
  const metricKey = metricKeyForProduct(productCategory);

  const metric = useMemo(
    () => metrics.find((m) => m.key === metricKey) ?? null,
    [metrics, metricKey],
  );

  const variants = useMemo(
    () => (metric?.variants ?? []).filter((v) => v.enabled),
    [metric],
  );

  const selectedVariant: CoaMetricVariant | null = useMemo(
    () => variants.find((v) => v.key === variantKey) ?? null,
    [variants, variantKey],
  );

  useEffect(() => {
    let cancelled = false;
    void getCoaMetrics()
      .then((rows) => {
        if (!cancelled) setMetrics(rows);
      })
      .catch(() => {
        if (!cancelled) setMetrics([]);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!needsEvidence) {
      setVariantKey("");
      return;
    }
    if (productCategory === "smartphone") {
      setVariantKey("instalment");
      return;
    }
    // Prefer sim as default for internet.
    const preferred =
      variants.find((v) => v.key === "sim")?.key ?? variants[0]?.key ?? "";
    setVariantKey(preferred);
  }, [needsEvidence, productCategory, variants]);

  function changeService(next: ServiceLine) {
    setServiceLine(next);
    setProductCategory(DEFAULT_PRODUCT_BY_SERVICE[next]);
  }

  async function onSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (coordinator.required && !coordinator.tcUserId) {
      toast.error("Select the coordinator who made this sale");
      return;
    }

    let evidencePayload:
      | ReturnType<VariantEvidenceFieldsHandle["buildClient"]>
      | undefined;
    if (needsEvidence) {
      if (!variantKey || !selectedVariant) {
        toast.error("Choose a logging option for this product");
        return;
      }
      const error = evidenceRef.current?.validate() ?? "Evidence form not ready";
      if (error) {
        toast.error(error);
        return;
      }
      if (evidenceRef.current?.busy) {
        toast.error("Wait for uploads to finish");
        return;
      }
      evidencePayload = evidenceRef.current!.buildClient();
    }

    setSaving(true);
    const result = await createSale({
      serviceLine,
      productCategory,
      productName: productName.trim(),
      quantity: Math.max(1, Number(quantity) || 1),
      amountRwf: Math.max(0, Number(amountRwf) || 0),
      customerName: customerName.trim(),
      customerPhone: customerPhone.trim(),
      // Noon UTC keeps the calendar day stable across time zones.
      soldAt: new Date(`${soldAt}T12:00:00.000Z`).toISOString(),
      geo,
      leadId: initial.leadId,
      onboardingId: initial.onboardingId,
      depositRwf: isFinancing && deposit ? Number(deposit) : undefined,
      installmentMonths:
        isFinancing && installmentMonths
          ? Number(installmentMonths)
          : undefined,
      notes: notes.trim(),
      tcUserId: coordinator.tcUserId,
      variantKey: needsEvidence ? variantKey : undefined,
      evidence: evidencePayload,
      // Prefer evidence serial; keeps legacy sale binding path as a fallback.
      simSerial: evidencePayload?.simNumber,
    });
    setSaving(false);

    if (!result.ok) {
      toast.error("Could not save sale", { description: result.error });
      return;
    }
    toast.success("Sale recorded");
    router.push(`/sales/${result.data.id}`);
  }

  const isFinancing = serviceLine === "device_financing";

  const variantOptions = variants.map((v) => ({
    value: v.key,
    label: v.label,
  }));

  return (
    <FormShell
      title="Record sale"
      description="Log a completed sale and the customer who bought it. Internet and smartphone sales also write COA performance evidence."
      cardTitle="Sale details"
      backHref="/sales"
      submitLabel="Save sale"
      saving={saving}
      onSubmit={onSubmit}
    >
      <FormField label="Service line">
        <ServiceSelect
          value={serviceLine}
          onChange={(value) => value !== "all" && changeService(value)}
        />
      </FormField>
      <FormField label="Product category">
        <OptionSelect
          value={productCategory}
          onChange={(value) => {
            setProductCategory(value as SaleProductCategory);
          }}
          options={PRODUCT_OPTIONS}
        />
      </FormField>

      {needsEvidence ? (
        <>
          {productCategory === "internet_4g" && variantOptions.length > 0 ? (
            <FormField
              label="Activation type"
              className="md:col-span-2"
              required
            >
              <OptionSelect
                value={variantKey}
                onChange={setVariantKey}
                options={variantOptions}
              />
              {selectedVariant?.description ? (
                <p className="mt-1 text-xs text-muted-foreground">
                  {selectedVariant.description}
                </p>
              ) : null}
            </FormField>
          ) : null}

          {selectedVariant ? (
            <VariantEvidenceFields
              key={selectedVariant.key}
              ref={evidenceRef}
              schema={selectedVariant.fieldSchema}
              variantKey={selectedVariant.key}
              holderUserId={coordinator.tcUserId}
              initialFullName={customerName}
              initialPhone={customerPhone}
            />
          ) : (
            <p className="md:col-span-2 text-sm text-muted-foreground">
              Loading evidence fields…
            </p>
          )}
        </>
      ) : null}

      <FormField label="Product name" htmlFor="product" className="md:col-span-2">
        <Input
          id="product"
          value={productName}
          onChange={(event) => setProductName(event.target.value)}
          required
        />
      </FormField>
      <FormField label="Quantity" htmlFor="qty">
        <Input
          id="qty"
          type="number"
          min={1}
          value={quantity}
          onChange={(event) => setQuantity(event.target.value)}
          required
        />
      </FormField>
      <FormField label="Amount (RWF)" htmlFor="amount">
        <Input
          id="amount"
          type="number"
          min={0}
          value={amountRwf}
          onChange={(event) => setAmountRwf(event.target.value)}
          required
        />
      </FormField>

      {!needsEvidence ? (
        <>
          <FormField label="Customer name" htmlFor="cname">
            <Input
              id="cname"
              value={customerName}
              onChange={(event) => setCustomerName(event.target.value)}
              required
            />
          </FormField>
          <FormField label="Customer phone" htmlFor="cphone">
            <Input
              id="cphone"
              value={customerPhone}
              onChange={(event) => setCustomerPhone(event.target.value)}
              required
            />
          </FormField>
        </>
      ) : (
        // Keep commercial customer fields in sync for sale row + evidence fallback.
        <>
          <FormField label="Customer name (sale record)" htmlFor="cname">
            <Input
              id="cname"
              value={customerName}
              onChange={(event) => setCustomerName(event.target.value)}
              required
            />
          </FormField>
          <FormField label="Customer phone (sale record)" htmlFor="cphone">
            <Input
              id="cphone"
              value={customerPhone}
              onChange={(event) => setCustomerPhone(event.target.value)}
              required
            />
          </FormField>
        </>
      )}

      <FormField label="Sold on" htmlFor="sold">
        <Input
          id="sold"
          type="date"
          value={soldAt}
          onChange={(event) => setSoldAt(event.target.value)}
          required
        />
      </FormField>
      {isFinancing ? (
        <>
          <FormField label="Deposit (RWF)" htmlFor="deposit">
            <Input
              id="deposit"
              type="number"
              min={0}
              value={deposit}
              onChange={(event) => setDeposit(event.target.value)}
            />
          </FormField>
          <FormField label="Installment months" htmlFor="months">
            <Input
              id="months"
              type="number"
              min={1}
              value={installmentMonths}
              onChange={(event) => setInstallmentMonths(event.target.value)}
            />
          </FormField>
        </>
      ) : null}
      <GeoFields value={geo} onChange={setGeo} options={options.data} />
      <CoordinatorField
        choice={coordinator}
        coordinators={options.data?.coordinators ?? []}
      />
      <FormField label="Notes" htmlFor="notes" className="md:col-span-2">
        <Textarea
          id="notes"
          value={notes}
          onChange={(event) => setNotes(event.target.value)}
          rows={2}
        />
      </FormField>
    </FormShell>
  );
}

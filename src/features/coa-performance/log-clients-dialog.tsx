"use client";

import { useMemo, useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import {
  CascadingGeoFields,
  type CascadingGeoValue,
} from "@/components/shared/cascading-geo-fields";
import { FormField } from "@/components/shared/form-field";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import {
  CLIENT_FIELD_REQUIREMENTS,
  CLIENT_OPTIONAL_FIELDS,
  createCoaEntry,
  type ClientRowInput,
} from "@/lib/api/coa-performance";
import type { CoaMetric, CoaMetricVariant } from "@/lib/api/coa-metrics";
import {
  isValidNid,
  nidInputProps,
  normalizeNidDigits,
} from "@/lib/validation/fields";

type ClientFormField =
  | "fullName"
  | "phone"
  | "email"
  | "nidNumber"
  | "accountRef"
  | "simNumber";

type ClientFormRow = ClientRowInput & {
  geo: CascadingGeoValue;
};

const emptyGeo = (): CascadingGeoValue => ({
  province: "",
  district: "",
  sector: "",
  cell: "",
});

const emptyClient = (): ClientFormRow => ({
  fullName: "",
  phone: "",
  email: "",
  nidNumber: "",
  accountRef: "",
  simNumber: "",
  geo: emptyGeo(),
});

const FIELD_LABELS: Record<ClientFormField, string> = {
  fullName: "Full name",
  phone: "Client phone number",
  email: "Email",
  nidNumber: "National ID",
  accountRef: "Bank account number",
  simNumber: "SIM serial",
};

interface LogClientsDialogProps {
  metric: CoaMetric | null;
  /** When set (e.g. SIM internet), sent with the entry. */
  variant?: CoaMetricVariant | null;
  month: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSaved: () => void;
}

export function LogClientsDialog({
  metric,
  variant = null,
  month,
  open,
  onOpenChange,
  onSaved,
}: LogClientsDialogProps) {
  const [clients, setClients] = useState<ClientFormRow[]>([emptyClient()]);
  const [notes, setNotes] = useState("");
  const [saving, setSaving] = useState(false);

  const isEzinsure = metric?.key === "ezinsure_agents_applied";
  const isBk = metric?.key === "bk_accounts";
  const needsGeo = isEzinsure || isBk;
  const geoDepth = isEzinsure ? "cell" : "sector";

  const requiredExtra = useMemo((): ClientFormField[] => {
    if (variant?.fieldSchema?.length) {
      return variant.fieldSchema
        .filter((f) => f.mapsTo && f.mapsTo !== "fullName" && f.required)
        .map((f) => f.mapsTo as ClientFormField);
    }
    return (metric
      ? CLIENT_FIELD_REQUIREMENTS[metric.key] ?? ["phone"]
      : ["phone"]) as ClientFormField[];
  }, [metric, variant]);

  const visibleFields = useMemo((): ClientFormField[] => {
    if (variant?.fieldSchema?.length) {
      const mapped = variant.fieldSchema
        .map((f) => f.mapsTo)
        .filter(Boolean) as ClientFormField[];
      return [...new Set<ClientFormField>(["fullName", ...mapped])];
    }
    const optional = (metric
      ? CLIENT_OPTIONAL_FIELDS[metric.key] ?? []
      : []) as ClientFormField[];
    return [
      ...new Set<ClientFormField>([
        "fullName",
        ...requiredExtra,
        ...optional,
      ]),
    ];
  }, [metric, requiredExtra, variant]);

  function reset() {
    setClients([emptyClient()]);
    setNotes("");
  }

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (!metric) return;

    for (const [i, client] of clients.entries()) {
      if (!String(client.fullName ?? "").trim()) {
        toast.error(`Client ${i + 1}: name is required`);
        return;
      }
      for (const field of requiredExtra) {
        if (!String(client[field] ?? "").trim()) {
          toast.error(`Client ${i + 1}: ${FIELD_LABELS[field]} is required`);
          return;
        }
      }
      if (requiredExtra.includes("nidNumber")) {
        const nid = normalizeNidDigits(String(client.nidNumber ?? ""));
        if (!isValidNid(nid, { exact16: true })) {
          toast.error(`Client ${i + 1}: National ID must be exactly 16 digits`);
          return;
        }
      }
      if (needsGeo) {
        const { province, district, sector, cell } = client.geo;
        if (!province.trim() || !district.trim() || !sector.trim()) {
          toast.error(
            `Client ${i + 1}: province, district, and sector are required`,
          );
          return;
        }
        if (isEzinsure && !cell.trim()) {
          toast.error(`Client ${i + 1}: cell is required`);
          return;
        }
      }
    }

    setSaving(true);
    const result = await createCoaEntry({
      metricKey: metric.key,
      month,
      variantKey: variant?.key,
      notes: notes.trim() || undefined,
      clients: clients.map((c) => ({
        fullName: c.fullName?.trim() || "",
        phone: c.phone?.trim() || undefined,
        email: c.email?.trim() || undefined,
        nidNumber: c.nidNumber?.trim()
          ? normalizeNidDigits(c.nidNumber)
          : undefined,
        accountRef: c.accountRef?.trim() || undefined,
        simNumber: c.simNumber?.trim() || undefined,
        variantKey: variant?.key,
        ...(needsGeo
          ? {
              province: c.geo.province.trim(),
              district: c.geo.district.trim(),
              sector: c.geo.sector.trim(),
              ...(isEzinsure ? { cell: c.geo.cell.trim() } : {}),
            }
          : {}),
      })),
    });
    setSaving(false);

    if (!result.ok) {
      toast.error("Could not save", { description: result.error });
      return;
    }

    const incompleteCount = isBk
      ? clients.filter((c) => !String(c.accountRef ?? "").trim()).length
      : 0;
    toast.success(
      `Logged ${clients.length} ${isEzinsure ? "applicant" : "client"}${
        clients.length === 1 ? "" : "s"
      }${
        incompleteCount > 0
          ? ` · ${incompleteCount} incomplete (add account number later)`
          : ""
      }`,
    );
    reset();
    onSaved();
    onOpenChange(false);
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next) reset();
        onOpenChange(next);
      }}
    >
      <DialogContent className="max-h-[90vh] max-w-2xl overflow-y-auto">
        <DialogHeader>
          <DialogTitle>
            Log {variant?.label ?? metric?.label ?? "performance"}
          </DialogTitle>
          <DialogDescription>
            {isBk
              ? `Add BK clients for ${month}. Account number can be added later — those rows stay Incomplete until completed.`
              : isEzinsure
                ? `Add Ezinsure applicants for ${month}. Include phone, email, and location down to cell.`
                : `Add one or more clients for ${month}. Required fields depend on this service line.`}
          </DialogDescription>
        </DialogHeader>

        <form className="space-y-4" onSubmit={(e) => void handleSubmit(e)}>
          {clients.map((client, index) => (
            <div
              key={index}
              className="space-y-3 rounded-[var(--radius-lg)] border border-border p-3"
            >
              <div className="flex items-center justify-between">
                <p className="text-sm font-medium">
                  {isEzinsure ? "Applicant" : "Client"} {index + 1}
                </p>
                {clients.length > 1 ? (
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() =>
                      setClients((rows) => rows.filter((_, i) => i !== index))
                    }
                  >
                    <Trash2 className="h-4 w-4" />
                    Remove
                  </Button>
                ) : null}
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                {visibleFields.map((field) => {
                  const required =
                    field === "fullName" || requiredExtra.includes(field);
                  return (
                    <FormField
                      key={field}
                      label={FIELD_LABELS[field]}
                      required={required}
                      className={
                        field === "fullName" || field === "accountRef"
                          ? "sm:col-span-2"
                          : undefined
                      }
                    >
                      <Input
                        value={String(client[field] ?? "")}
                        onChange={(e) =>
                          setClients((rows) =>
                            rows.map((row, i) =>
                              i === index
                                ? {
                                    ...row,
                                    [field]:
                                      field === "nidNumber"
                                        ? normalizeNidDigits(e.target.value)
                                        : e.target.value,
                                  }
                                : row,
                            ),
                          )
                        }
                        required={required}
                        type={field === "email" ? "email" : "text"}
                        {...(field === "nidNumber" ? nidInputProps() : {})}
                      />
                      {field === "accountRef" && isBk ? (
                        <p className="text-xs text-muted-foreground">
                          Optional now — leave blank to save as Incomplete and
                          add the account number later.
                        </p>
                      ) : null}
                    </FormField>
                  );
                })}
              </div>
              {needsGeo ? (
                <div className="grid gap-3 sm:grid-cols-2">
                  <CascadingGeoFields
                    value={client.geo}
                    onChange={(geo) =>
                      setClients((rows) =>
                        rows.map((row, i) =>
                          i === index ? { ...row, geo } : row,
                        ),
                      )
                    }
                    depth={geoDepth}
                    required
                  />
                </div>
              ) : null}
            </div>
          ))}

          <Button
            type="button"
            variant="secondary"
            size="sm"
            onClick={() => setClients((rows) => [...rows, emptyClient()])}
          >
            <Plus className="h-4 w-4" />
            Add another {isEzinsure ? "applicant" : "client"}
          </Button>

          <FormField label="Notes (optional)">
            <textarea
              className="min-h-16 w-full rounded-md border border-border bg-background px-3 py-2 text-sm outline-none focus-visible:ring-2 focus-visible:ring-primary-600"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
            />
          </FormField>

          <DialogFooter>
            <Button
              type="button"
              variant="secondary"
              onClick={() => onOpenChange(false)}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={saving}>
              {saving ? "Saving…" : "Save evidence"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

"use client";

import {
  forwardRef,
  useEffect,
  useImperativeHandle,
  useMemo,
  useState,
} from "react";
import { MapPin, Upload } from "lucide-react";
import { toast } from "sonner";
import { FormField } from "@/components/shared/form-field";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { StockSerialPicker } from "@/features/inventory/stock-serial-picker";
import {
  uploadCoaClientDoc,
  uploadCoaGpsPhoto,
} from "@/lib/api/coa-performance";
import type { CoaVariantFieldDef } from "@/lib/api/coa-metrics";
import { getStockBalances } from "@/lib/api/stock";
import { useAuth } from "@/lib/auth/auth-context";
import {
  isValidNid,
  isValidRwandaMobile,
  normalizeNidDigits,
  normalizeRwandaMobile,
  nidInputProps,
  rwandaPhoneInputProps,
} from "@/lib/validation/fields";

function stockTypeForField(fieldKey: string): string | null {
  if (fieldKey === "simNumber" || fieldKey === "fourGNumber") return null;
  if (fieldKey === "routerSerial") return "router";
  if (fieldKey === "smartphoneSerial") return "smartphone";
  return null;
}

function isSimSerialField(fieldKey: string): boolean {
  return fieldKey === "simNumber" || fieldKey === "fourGNumber";
}

function todayIsoDate(): string {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

type FormValues = Record<string, string>;

export type VariantEvidenceClientPayload = {
  fullName?: string;
  phone?: string;
  email?: string;
  nidNumber?: string;
  accountRef?: string;
  simNumber?: string;
  variantKey: string;
  data?: Record<string, unknown>;
  gpsLat?: number;
  gpsLng?: number;
  gpsPhotoKey?: string;
  stockUnitIds?: string[];
  manualSerial?: boolean;
};

export interface VariantEvidenceFieldsHandle {
  /** Returns an error message, or null when valid. */
  validate: () => string | null;
  buildClient: () => VariantEvidenceClientPayload;
  busy: boolean;
}

interface VariantEvidenceFieldsProps {
  schema: CoaVariantFieldDef[];
  variantKey: string;
  /** Stock holder for serial pickers (sale coordinator / self). */
  holderUserId?: string;
  /** Prefill mapped customer fields. */
  initialFullName?: string;
  initialPhone?: string;
  className?: string;
}

export const VariantEvidenceFields = forwardRef<
  VariantEvidenceFieldsHandle,
  VariantEvidenceFieldsProps
>(function VariantEvidenceFields(
  {
    schema,
    variantKey,
    holderUserId,
    initialFullName,
    initialPhone,
    className,
  },
  ref,
) {
  const { user } = useAuth();

  const defaults = useMemo(() => {
    const values: FormValues = {};
    for (const field of schema) {
      if (field.type === "date") values[field.key] = todayIsoDate();
      else if (field.defaultFrom === "actorName")
        values[field.key] = user?.name ?? "";
      else if (field.defaultFrom === "actorDistrict") {
        values[field.key] = user?.workingDistrict ?? "";
      } else if (field.type === "select" && field.options?.[0]) {
        values[field.key] = field.options[0].value;
      } else if (field.mapsTo === "fullName" && initialFullName) {
        values[field.key] = initialFullName;
      } else if (field.mapsTo === "phone" && initialPhone) {
        values[field.key] = initialPhone;
      } else {
        values[field.key] = "";
      }
    }
    return values;
  }, [schema, user?.name, user?.workingDistrict, initialFullName, initialPhone]);

  const [values, setValues] = useState<FormValues>(defaults);
  const [stockUnitByField, setStockUnitByField] = useState<
    Record<string, string>
  >({});
  const [manualSerialByField, setManualSerialByField] = useState<
    Record<string, boolean>
  >({});
  const [gpsLat, setGpsLat] = useState<number | null>(null);
  const [gpsLng, setGpsLng] = useState<number | null>(null);
  const [gpsAccuracy, setGpsAccuracy] = useState<number | null>(null);
  const [gpsPhotoKey, setGpsPhotoKey] = useState<string | null>(null);
  const [gpsPhotoName, setGpsPhotoName] = useState<string | null>(null);
  const [fileMetaByField, setFileMetaByField] = useState<
    Record<
      string,
      {
        storageKey: string;
        originalName: string;
        contentType: string;
        sizeBytes: number;
      }
    >
  >({});
  const [uploadingFileKey, setUploadingFileKey] = useState<string | null>(null);
  const [locating, setLocating] = useState(false);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [simBalance, setSimBalance] = useState<number | null>(null);
  const [simBalanceLoading, setSimBalanceLoading] = useState(false);

  const needsSimBalance = useMemo(
    () => schema.some((field) => isSimSerialField(field.key)),
    [schema],
  );

  useEffect(() => {
    setValues(defaults);
    setStockUnitByField({});
    setManualSerialByField({});
    setGpsLat(null);
    setGpsLng(null);
    setGpsAccuracy(null);
    setGpsPhotoKey(null);
    setGpsPhotoName(null);
    setFileMetaByField({});
    setSimBalance(null);
    setUploadingFileKey(null);
  }, [defaults, variantKey]);

  useEffect(() => {
    if (!needsSimBalance) return;
    let cancelled = false;
    setSimBalanceLoading(true);
    void getStockBalances({
      typeKey: "sim_4g",
      mine: true,
    })
      .then((rows) => {
        if (cancelled) return;
        setSimBalance(rows[0]?.quantity ?? 0);
      })
      .catch(() => {
        if (!cancelled) setSimBalance(null);
      })
      .finally(() => {
        if (!cancelled) setSimBalanceLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [needsSimBalance, holderUserId, variantKey]);

  function patch(key: string, value: string) {
    setValues((prev) => ({ ...prev, [key]: value }));
  }

  function captureLocation() {
    if (!navigator.geolocation) {
      toast.error("Geolocation is not supported in this browser");
      return;
    }
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setGpsLat(pos.coords.latitude);
        setGpsLng(pos.coords.longitude);
        setGpsAccuracy(
          Number.isFinite(pos.coords.accuracy) ? pos.coords.accuracy : null,
        );
        setLocating(false);
        toast.success("Location captured");
      },
      (err) => {
        setLocating(false);
        toast.error("Could not get location", {
          description: err.message || "Allow location access and try again.",
        });
      },
      { enableHighAccuracy: true, timeout: 20000, maximumAge: 0 },
    );
  }

  async function onGpsPhotoSelected(file: File | undefined) {
    if (!file) return;
    setUploadingPhoto(true);
    const result = await uploadCoaGpsPhoto(file);
    setUploadingPhoto(false);
    if (!result.ok) {
      toast.error("Could not upload GPS photo", { description: result.error });
      return;
    }
    setGpsPhotoKey(result.data.storageKey);
    setGpsPhotoName(file.name);
    toast.success("GPS photo uploaded");
  }

  async function onClientDocSelected(fieldKey: string, file: File | undefined) {
    if (!file) return;
    setUploadingFileKey(fieldKey);
    const result = await uploadCoaClientDoc(file);
    setUploadingFileKey(null);
    if (!result.ok) {
      toast.error("Could not upload document", { description: result.error });
      return;
    }
    setFileMetaByField((prev) => ({
      ...prev,
      [fieldKey]: {
        storageKey: result.data.storageKey,
        originalName: result.data.originalName || file.name,
        contentType: result.data.contentType,
        sizeBytes: result.data.sizeBytes,
      },
    }));
    toast.success("Document uploaded");
  }

  useImperativeHandle(
    ref,
    () => ({
      busy: uploadingPhoto || Boolean(uploadingFileKey),
      validate: () => {
        for (const field of schema) {
          if (field.type === "gps") {
            const hasCoords = gpsLat != null && gpsLng != null;
            if (field.required && !hasCoords && !gpsPhotoKey) {
              return "Capture GPS coordinates or upload a map photo";
            }
            continue;
          }
          if (field.type === "file") {
            if (field.required && !fileMetaByField[field.key]?.storageKey) {
              return `${field.label} is required`;
            }
            continue;
          }
          if (isSimSerialField(field.key)) {
            const raw = (values[field.key] ?? "").trim();
            if (field.required && raw.length < 3) {
              return `Enter ${field.label} (at least 3 characters)`;
            }
            if (raw && simBalance != null && simBalance < 1) {
              return "No SIMs left on hand — ask admin to assign more stock";
            }
            continue;
          }
          const stockType = stockTypeForField(field.key);
          if (stockType) {
            if (manualSerialByField[field.key]) {
              const raw = (values[field.key] ?? "").trim();
              if (field.required && raw.length < 3) {
                return `Enter ${field.label} (at least 3 characters)`;
              }
            } else if (field.required && !stockUnitByField[field.key]) {
              return `Select ${field.label} from your stock`;
            }
            continue;
          }
          const raw = (values[field.key] ?? "").trim();
          if (field.required && !raw) {
            return `${field.label} is required`;
          }
          if (!raw) continue;
          if (field.type === "phone" && !isValidRwandaMobile(raw)) {
            return `${field.label}: enter 10 digits starting with 07`;
          }
          if (field.type === "nid" && !isValidNid(raw, { exact16: true })) {
            return `${field.label} must be exactly 16 digits`;
          }
        }
        return null;
      },
      buildClient: () => {
        const stockUnitIds = [
          ...new Set(Object.values(stockUnitByField).filter(Boolean)),
        ];
        const usesManualSerial = Object.values(manualSerialByField).some(
          Boolean,
        );

        const data: Record<string, unknown> = {};
        const client: VariantEvidenceClientPayload = {
          variantKey,
          stockUnitIds: usesManualSerial ? [] : stockUnitIds,
          manualSerial: usesManualSerial || undefined,
        };

        for (const field of schema) {
          if (field.type === "gps") continue;
          if (field.type === "file") {
            const meta = fileMetaByField[field.key];
            if (meta) data[field.key] = meta;
            continue;
          }
          let raw = (values[field.key] ?? "").trim();
          if (!raw) continue;
          if (field.type === "phone") raw = normalizeRwandaMobile(raw);
          if (field.type === "nid") raw = normalizeNidDigits(raw);

          if (field.mapsTo === "fullName") client.fullName = raw;
          else if (field.mapsTo === "phone") client.phone = raw;
          else if (field.mapsTo === "email") client.email = raw;
          else if (field.mapsTo === "nidNumber") client.nidNumber = raw;
          else if (field.mapsTo === "accountRef") client.accountRef = raw;
          else if (field.mapsTo === "simNumber") client.simNumber = raw;
          else data[field.key] = raw;
        }

        if (Object.keys(data).length > 0) client.data = data;
        if (gpsLat != null && gpsLng != null) {
          client.gpsLat = gpsLat;
          client.gpsLng = gpsLng;
        }
        if (gpsPhotoKey) client.gpsPhotoKey = gpsPhotoKey;
        return client;
      },
    }),
    [
      schema,
      variantKey,
      values,
      stockUnitByField,
      manualSerialByField,
      fileMetaByField,
      gpsLat,
      gpsLng,
      gpsPhotoKey,
      simBalance,
      uploadingPhoto,
      uploadingFileKey,
    ],
  );

  const mapPreviewUrl =
    gpsLat != null && gpsLng != null
      ? `https://www.openstreetmap.org/export/embed.html?bbox=${gpsLng - 0.01}%2C${gpsLat - 0.01}%2C${gpsLng + 0.01}%2C${gpsLat + 0.01}&layer=mapnik&marker=${gpsLat}%2C${gpsLng}`
      : null;

  return (
    <div className={className ?? "grid gap-4 md:grid-cols-2 md:col-span-2"}>
      {schema.map((field) => {
        if (isSimSerialField(field.key)) {
          return (
            <FormField
              key={field.key}
              label={field.label}
              required={field.required}
              className="md:col-span-2"
            >
              <Input
                value={values[field.key] ?? ""}
                onChange={(e) => patch(field.key, e.target.value)}
                placeholder={
                  field.placeholder ?? "Enter SIM serial for this customer"
                }
                className="font-mono"
                required={field.required}
                minLength={field.required ? 3 : undefined}
              />
              <p className="text-xs text-muted-foreground">
                {simBalanceLoading
                  ? "Checking SIM stock…"
                  : simBalance == null
                    ? "Deducts one SIM from the seller's on-hand quantity balance."
                    : simBalance < 1
                      ? "No SIMs left on hand. Assign more stock before selling."
                      : `${simBalance.toLocaleString()} SIM${simBalance === 1 ? "" : "s"} left on hand — this sale uses 1.`}
              </p>
            </FormField>
          );
        }

        const stockType = stockTypeForField(field.key);
        if (stockType) {
          return (
            <div key={field.key} className="md:col-span-2">
              <StockSerialPicker
                label={field.label}
                typeKey={stockType}
                required={field.required}
                allowManual={stockType !== "smartphone"}
                holderUserId={holderUserId}
                value={stockUnitByField[field.key]}
                manualSerial={values[field.key] ?? ""}
                excludeIds={Object.entries(stockUnitByField)
                  .filter(([key]) => key !== field.key)
                  .map(([, id]) => id)}
                onChange={(unit) => {
                  setManualSerialByField((prev) => {
                    const next = { ...prev };
                    delete next[field.key];
                    return next;
                  });
                  setStockUnitByField((prev) => {
                    const next = { ...prev };
                    if (!unit) delete next[field.key];
                    else next[field.key] = unit.id;
                    return next;
                  });
                  patch(field.key, unit?.serial ?? "");
                }}
                onManualSerialChange={(serial) => {
                  setManualSerialByField((prev) => {
                    const next = { ...prev };
                    if (serial.trim()) next[field.key] = true;
                    else delete next[field.key];
                    return next;
                  });
                  setStockUnitByField((prev) => {
                    const next = { ...prev };
                    delete next[field.key];
                    return next;
                  });
                  patch(field.key, serial);
                }}
              />
            </div>
          );
        }

        if (field.type === "file") {
          const meta = fileMetaByField[field.key];
          const uploading = uploadingFileKey === field.key;
          return (
            <div key={field.key} className="md:col-span-2">
              <FormField label={field.label} required={field.required}>
                {field.templateUrl ? (
                  <p className="mb-2 text-xs text-muted-foreground">
                    <a
                      href={field.templateUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="font-medium text-primary-600 underline"
                    >
                      Download blank template
                    </a>
                  </p>
                ) : null}
                <label className="inline-flex">
                  <input
                    type="file"
                    accept="application/pdf,image/jpeg,image/png,image/webp"
                    className="hidden"
                    onChange={(e) =>
                      void onClientDocSelected(field.key, e.target.files?.[0])
                    }
                  />
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    disabled={uploading || Boolean(uploadingFileKey)}
                    onClick={(e) => {
                      const input =
                        e.currentTarget.parentElement?.querySelector("input");
                      input?.click();
                    }}
                  >
                    <Upload className="h-4 w-4" />
                    {uploading
                      ? "Uploading…"
                      : meta
                        ? "Replace document"
                        : "Upload document"}
                  </Button>
                </label>
                {meta ? (
                  <p className="mt-1.5 text-xs text-foreground-secondary">
                    {meta.originalName} · {(meta.sizeBytes / 1024).toFixed(0)} KB
                  </p>
                ) : null}
              </FormField>
            </div>
          );
        }

        if (field.type === "gps") {
          return (
            <div key={field.key} className="space-y-3 md:col-span-2">
              <FormField label={field.label} required={field.required}>
                <div className="flex flex-wrap gap-2">
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    disabled={locating}
                    onClick={captureLocation}
                  >
                    <MapPin className="h-4 w-4" />
                    {locating ? "Locating…" : "Use my current location"}
                  </Button>
                  <label className="inline-flex">
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      className="hidden"
                      onChange={(e) =>
                        void onGpsPhotoSelected(e.target.files?.[0])
                      }
                    />
                    <Button
                      type="button"
                      variant="secondary"
                      size="sm"
                      disabled={uploadingPhoto}
                      onClick={(e) => {
                        const input =
                          e.currentTarget.parentElement?.querySelector("input");
                        input?.click();
                      }}
                    >
                      <Upload className="h-4 w-4" />
                      {uploadingPhoto
                        ? "Uploading…"
                        : gpsPhotoName
                          ? "Replace map photo"
                          : "Upload map photo"}
                    </Button>
                  </label>
                </div>
              </FormField>
              {gpsLat != null && gpsLng != null ? (
                <p className="text-xs text-foreground-secondary">
                  Captured {gpsLat.toFixed(6)}, {gpsLng.toFixed(6)}
                  {gpsAccuracy != null
                    ? ` · ±${Math.round(gpsAccuracy)} m`
                    : ""}
                </p>
              ) : null}
              {gpsPhotoName ? (
                <p className="text-xs text-foreground-secondary">
                  Photo: {gpsPhotoName}
                </p>
              ) : null}
              {mapPreviewUrl ? (
                <div className="overflow-hidden rounded-md border border-border">
                  <iframe
                    title="GPS preview"
                    src={mapPreviewUrl}
                    className="h-44 w-full"
                    loading="lazy"
                  />
                </div>
              ) : null}
            </div>
          );
        }

        if (field.type === "select") {
          return (
            <FormField
              key={field.key}
              label={field.label}
              required={field.required}
            >
              <select
                className="h-10 w-full rounded-md border border-border bg-background px-3 text-sm outline-none focus-visible:ring-2 focus-visible:ring-primary-600"
                value={values[field.key] ?? ""}
                onChange={(e) => patch(field.key, e.target.value)}
                required={field.required}
              >
                {(field.options ?? []).map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </FormField>
          );
        }

        const inputProps =
          field.type === "phone"
            ? rwandaPhoneInputProps()
            : field.type === "nid"
              ? nidInputProps()
              : {};

        return (
          <FormField
            key={field.key}
            label={field.label}
            required={field.required}
            className={
              field.key === "customerName" || field.key === "fullName"
                ? "md:col-span-2"
                : undefined
            }
          >
            <Input
              type={field.type === "date" ? "date" : "text"}
              value={values[field.key] ?? ""}
              onChange={(e) => {
                let next = e.target.value;
                if (field.type === "nid") next = normalizeNidDigits(next);
                patch(field.key, next);
              }}
              placeholder={field.placeholder}
              required={field.required}
              {...inputProps}
            />
          </FormField>
        );
      })}
    </div>
  );
});

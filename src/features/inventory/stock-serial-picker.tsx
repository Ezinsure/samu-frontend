"use client";

import { useEffect, useState } from "react";
import { FormField } from "@/components/shared/form-field";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  getAvailableStockUnits,
  type AvailableStockUnit,
} from "@/lib/api/stock";
import { cn } from "@/lib/utils";

interface StockSerialPickerProps {
  label: string;
  typeKey: string;
  value?: string;
  /** Serial text when using manual entry mode. */
  manualSerial?: string;
  required?: boolean;
  disabled?: boolean;
  /** Allow typing a serial for devices not yet in SAMU stock. */
  allowManual?: boolean;
  /** Exclude already-selected unit ids from other pickers on the same form. */
  excludeIds?: string[];
  holderUserId?: string;
  onChange: (unit: AvailableStockUnit | null) => void;
  onManualSerialChange?: (serial: string) => void;
}

export function StockSerialPicker({
  label,
  typeKey,
  value,
  manualSerial = "",
  required,
  disabled,
  allowManual = false,
  excludeIds = [],
  holderUserId,
  onChange,
  onManualSerialChange,
}: StockSerialPickerProps) {
  const [units, setUnits] = useState<AvailableStockUnit[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [mode, setMode] = useState<"stock" | "manual">(
    allowManual && !value && manualSerial ? "manual" : "stock",
  );

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);
    void getAvailableStockUnits({
      typeKey,
      pageSize: 100,
      holderUserId,
    })
      .then((page) => {
        if (cancelled) return;
        setUnits(page.data);
      })
      .catch((err) => {
        if (cancelled) return;
        setError(err instanceof Error ? err.message : "Could not load stock");
        setUnits([]);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [typeKey, holderUserId]);

  const options = units.filter(
    (unit) => unit.id === value || !excludeIds.includes(unit.id),
  );

  function switchMode(next: "stock" | "manual") {
    setMode(next);
    if (next === "manual") {
      onChange(null);
    } else {
      onManualSerialChange?.("");
    }
  }

  return (
    <FormField label={label} required={required}>
      {allowManual ? (
        <div className="mb-2 flex gap-1 rounded-md border border-border p-1 text-xs">
          <button
            type="button"
            className={cn(
              "flex-1 rounded px-2 py-1.5 font-medium transition-colors",
              mode === "stock"
                ? "bg-primary-600 text-white"
                : "text-foreground-muted hover:bg-muted",
            )}
            onClick={() => switchMode("stock")}
            disabled={disabled}
          >
            Pick from my stock
          </button>
          <button
            type="button"
            className={cn(
              "flex-1 rounded px-2 py-1.5 font-medium transition-colors",
              mode === "manual"
                ? "bg-primary-600 text-white"
                : "text-foreground-muted hover:bg-muted",
            )}
            onClick={() => switchMode("manual")}
            disabled={disabled}
          >
            Enter serial manually
          </button>
        </div>
      ) : null}

      {mode === "manual" && allowManual ? (
        <>
          <Input
            value={manualSerial}
            onChange={(e) => onManualSerialChange?.(e.target.value)}
            placeholder="Serial on the device"
            className="font-mono"
            required={required}
            disabled={disabled}
            minLength={required ? 3 : undefined}
          />
          <p className="text-xs text-muted-foreground">
            Use this for pre-system or walk-in devices that are not in your
            assigned stock. The serial is stored on the evidence only.
          </p>
        </>
      ) : (
        <>
          <Select
            value={value ?? ""}
            onValueChange={(next) => {
              if (!next) {
                onChange(null);
                return;
              }
              const unit = options.find((row) => row.id === next) ?? null;
              onChange(unit);
            }}
            disabled={disabled || loading}
          >
            <SelectTrigger>
              <SelectValue
                placeholder={
                  loading
                    ? "Loading stock…"
                    : options.length === 0
                      ? "No units in hand"
                      : "Select serial"
                }
              />
            </SelectTrigger>
            <SelectContent>
              {options.map((unit) => (
                <SelectItem key={unit.id} value={unit.id}>
                  <span className="font-mono">{unit.serial}</span>
                  {unit.status === "returned_by_customer" ? " · returned" : ""}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          {error ? (
            <p className="text-xs text-[var(--samu-danger)]">{error}</p>
          ) : options.length === 0 && !loading ? (
            <p className="text-xs text-muted-foreground">
              {allowManual
                ? "No units in hand — switch to manual entry for pre-system devices, or ask Admin to assign more."
                : `Accept an assignment first, or ask Admin to assign more ${typeKey.replaceAll("_", " ")} units.`}
            </p>
          ) : null}
        </>
      )}
    </FormField>
  );
}

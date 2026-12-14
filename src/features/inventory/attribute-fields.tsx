"use client";

import { useState } from "react";
import { Plus } from "lucide-react";
import { toast } from "sonner";
import { FormField } from "@/components/shared/form-field";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type { StockAttributeFieldDef } from "@/lib/api/stock";

interface AttributeFieldsProps {
  fields: StockAttributeFieldDef[];
  values: Record<string, string>;
  onChange: (key: string, value: string) => void;
  disabled?: boolean;
  idPrefix?: string;
  /**
   * When set, admins can persist a custom "Other" value onto the type catalog
   * so it appears in the select next time (e.g. phone models).
   */
  onPersistOption?: (
    fieldKey: string,
    value: string,
  ) => Promise<{ value: string; label: string } | null>;
}

/** Renders schema-driven stock attribute editors (text + select, with Other). */
export function AttributeFields({
  fields,
  values,
  onChange,
  disabled,
  idPrefix = "attr",
  onPersistOption,
}: AttributeFieldsProps) {
  const [savingKey, setSavingKey] = useState<string | null>(null);
  const [localOptions, setLocalOptions] = useState<
    Record<string, Array<{ value: string; label: string }>>
  >({});

  if (fields.length === 0) return null;

  return (
    <div className="grid gap-3 sm:grid-cols-2">
      {fields.map((field) => {
        const current = values[field.key] ?? "";
        const baseOptions = localOptions[field.key] ?? field.options ?? [];
        const isSelect = field.type === "select" && baseOptions.length > 0;
        const optionValues = new Set(baseOptions.map((o) => o.value));
        const allowsOther = optionValues.has("Other");
        const isCustom =
          isSelect &&
          allowsOther &&
          current.length > 0 &&
          !optionValues.has(current);
        const selectValue = isCustom ? "Other" : current || undefined;
        const canPersist =
          Boolean(onPersistOption) &&
          isCustom &&
          current.trim().length > 0 &&
          !disabled;

        return (
          <div key={field.key} className="space-y-2">
            <FormField
              label={field.label}
              htmlFor={`${idPrefix}-${field.key}`}
              required={field.required}
            >
              {isSelect ? (
                <Select
                  value={selectValue}
                  onValueChange={(value) => {
                    if (value === "Other") {
                      onChange(field.key, isCustom ? current : "");
                      return;
                    }
                    onChange(field.key, value);
                  }}
                  disabled={disabled}
                >
                  <SelectTrigger id={`${idPrefix}-${field.key}`}>
                    <SelectValue placeholder={field.placeholder ?? "Select"} />
                  </SelectTrigger>
                  <SelectContent>
                    {baseOptions.map((option) => (
                      <SelectItem key={option.value} value={option.value}>
                        {option.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              ) : (
                <Input
                  id={`${idPrefix}-${field.key}`}
                  value={current}
                  onChange={(e) => onChange(field.key, e.target.value)}
                  placeholder={field.placeholder}
                  disabled={disabled}
                  required={field.required}
                />
              )}
            </FormField>
            {isSelect && allowsOther && (selectValue === "Other" || isCustom) ? (
              <div className="flex gap-2">
                <Input
                  id={`${idPrefix}-${field.key}-other`}
                  value={isCustom || selectValue === "Other" ? current : ""}
                  onChange={(e) => onChange(field.key, e.target.value)}
                  placeholder={`Custom ${field.label.toLowerCase()}`}
                  disabled={disabled}
                  required={field.required}
                  className="flex-1"
                />
                {onPersistOption ? (
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    className="shrink-0"
                    disabled={!canPersist || savingKey === field.key}
                    onClick={() => {
                      const trimmed = current.trim();
                      if (!trimmed) return;
                      setSavingKey(field.key);
                      void onPersistOption(field.key, trimmed)
                        .then((option) => {
                          if (!option) return;
                          setLocalOptions((prev) => {
                            const existing =
                              prev[field.key] ?? field.options ?? [];
                            if (existing.some((o) => o.value === option.value)) {
                              return prev;
                            }
                            const withoutOther = existing.filter(
                              (o) => o.value !== "Other",
                            );
                            const hasOther = existing.some(
                              (o) => o.value === "Other",
                            );
                            return {
                              ...prev,
                              [field.key]: [
                                ...withoutOther,
                                option,
                                ...(hasOther
                                  ? [{ value: "Other", label: "Other" }]
                                  : []),
                              ],
                            };
                          });
                          onChange(field.key, option.value);
                          toast.success(`${field.label} saved for next time`);
                        })
                        .catch((err) => {
                          toast.error(
                            err instanceof Error
                              ? err.message
                              : `Could not save ${field.label.toLowerCase()}`,
                          );
                        })
                        .finally(() => setSavingKey(null));
                    }}
                  >
                    <Plus className="h-4 w-4" />
                    {savingKey === field.key ? "Saving…" : "Save"}
                  </Button>
                ) : null}
              </div>
            ) : null}
          </div>
        );
      })}
    </div>
  );
}

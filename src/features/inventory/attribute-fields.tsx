"use client";

import { FormField } from "@/components/shared/form-field";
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
}

/** Renders schema-driven stock attribute editors (text + select, with Other). */
export function AttributeFields({
  fields,
  values,
  onChange,
  disabled,
  idPrefix = "attr",
}: AttributeFieldsProps) {
  if (fields.length === 0) return null;

  return (
    <div className="grid gap-3 sm:grid-cols-2">
      {fields.map((field) => {
        const current = values[field.key] ?? "";
        const isSelect = field.type === "select" && (field.options?.length ?? 0) > 0;
        const optionValues = new Set((field.options ?? []).map((o) => o.value));
        const allowsOther = optionValues.has("Other");
        const isCustom =
          isSelect &&
          allowsOther &&
          current.length > 0 &&
          !optionValues.has(current);
        const selectValue = isCustom ? "Other" : current || undefined;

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
                    {(field.options ?? []).map((option) => (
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
              <Input
                id={`${idPrefix}-${field.key}-other`}
                value={isCustom || selectValue === "Other" ? current : ""}
                onChange={(e) => onChange(field.key, e.target.value)}
                placeholder={`Custom ${field.label.toLowerCase()}`}
                disabled={disabled}
                required={field.required}
              />
            ) : null}
          </div>
        );
      })}
    </div>
  );
}

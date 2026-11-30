"use client";

import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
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
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import {
  STOCK_UNIT_EDIT_REASON_OPTIONS,
  updateStockUnit,
  type StockItemType,
  type StockUnitDetail,
  type StockUnitEditReason,
} from "@/lib/api/stock";

const METADATA_STATUSES = new Set([
  "in_warehouse",
  "with_holder",
  "returned_by_customer",
]);

interface EditUnitDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  unit: StockUnitDetail;
  type?: StockItemType | null;
  onSaved: (unit: StockUnitDetail) => void;
}

export function EditUnitDialog({
  open,
  onOpenChange,
  unit,
  type,
  onSaved,
}: EditUnitDialogProps) {
  const attrFields = useMemo(
    () => type?.attributesSchema?.fields ?? [],
    [type?.attributesSchema?.fields],
  );
  const canEditMetadata = METADATA_STATUSES.has(unit.status);

  const [serial, setSerial] = useState(unit.serial);
  const [condition, setCondition] = useState(unit.condition ?? "");
  const [notes, setNotes] = useState(unit.notes ?? "");
  const [attributes, setAttributes] = useState<Record<string, string>>({});
  const [reasonCode, setReasonCode] =
    useState<StockUnitEditReason>("data_correction");
  const [note, setNote] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setSerial(unit.serial);
    setCondition(unit.condition ?? "");
    setNotes(unit.notes ?? "");
    const next: Record<string, string> = {};
    for (const field of attrFields) {
      const raw = unit.attributes?.[field.key];
      next[field.key] = typeof raw === "string" ? raw : "";
    }
    // Preserve unknown attribute keys already on the unit.
    if (unit.attributes) {
      for (const [key, value] of Object.entries(unit.attributes)) {
        if (!(key in next) && typeof value === "string") next[key] = value;
      }
    }
    setAttributes(next);
    setReasonCode("data_correction");
    setNote("");
  }, [open, unit, attrFields]);

  const initialAttrsJson = useMemo(() => {
    const out: Record<string, string> = {};
    if (unit.attributes) {
      for (const [key, value] of Object.entries(unit.attributes)) {
        if (typeof value === "string" && value.trim()) out[key] = value.trim();
      }
    }
    return JSON.stringify(out);
  }, [unit.attributes]);

  async function handleSave() {
    if (!note.trim() || note.trim().length < 3) {
      toast.error("Add a short explanation (at least 3 characters)");
      return;
    }

    const payload: Parameters<typeof updateStockUnit>[1] = {
      reasonCode,
      note: note.trim(),
    };

    if (canEditMetadata) {
      const nextSerial = serial.trim().toUpperCase().replace(/\s+/g, "");
      if (nextSerial !== unit.serial) payload.serial = nextSerial;

      const nextCondition = condition.trim() || null;
      if (nextCondition !== (unit.condition ?? null)) {
        payload.condition = nextCondition;
      }

      const cleanedAttrs: Record<string, string> = {};
      for (const [key, value] of Object.entries(attributes)) {
        const trimmed = value.trim();
        if (trimmed) cleanedAttrs[key] = trimmed;
      }
      if (JSON.stringify(cleanedAttrs) !== initialAttrsJson) {
        payload.attributes =
          Object.keys(cleanedAttrs).length > 0 ? cleanedAttrs : null;
      }
    }

    const nextNotes = notes.trim() || null;
    if (nextNotes !== (unit.notes ?? null)) {
      payload.notes = nextNotes;
    }

    if (
      payload.serial === undefined &&
      payload.attributes === undefined &&
      payload.condition === undefined &&
      payload.notes === undefined
    ) {
      toast.error("No changes to save");
      return;
    }

    setSaving(true);
    const result = await updateStockUnit(unit.id, payload);
    setSaving(false);
    if (!result.ok) {
      toast.error("Could not update device", { description: result.error });
      return;
    }
    toast.success("Device details updated");
    onOpenChange(false);
    onSaved(result.data);
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[92vh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Edit device details</DialogTitle>
          <DialogDescription>
            Correct intake typos or metadata. Changes are audited; assignment
            history snapshots are not rewritten.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          {!canEditMetadata ? (
            <p className="rounded-[var(--radius-md)] border border-border bg-muted/30 px-3 py-2 text-xs text-muted-foreground">
              This unit is {unit.status.replaceAll("_", " ")}. Only notes can be
              edited in this status. Serial and brand/model need warehouse,
              holder, or customer-return status (and no open transfer).
            </p>
          ) : null}

          <FormField label="Serial" htmlFor="edit-serial" required>
            <Input
              id="edit-serial"
              value={serial}
              onChange={(e) => setSerial(e.target.value)}
              disabled={!canEditMetadata || saving}
              className="font-mono"
            />
          </FormField>

          {attrFields.map((field) => (
            <FormField
              key={field.key}
              label={field.label}
              htmlFor={`edit-attr-${field.key}`}
              required={field.required}
            >
              {field.type === "select" && field.options?.length ? (
                <Select
                  value={attributes[field.key] || undefined}
                  onValueChange={(value) =>
                    setAttributes((prev) => ({ ...prev, [field.key]: value }))
                  }
                  disabled={!canEditMetadata || saving}
                >
                  <SelectTrigger id={`edit-attr-${field.key}`}>
                    <SelectValue placeholder={field.placeholder ?? "Select"} />
                  </SelectTrigger>
                  <SelectContent>
                    {field.options.map((option) => (
                      <SelectItem key={option.value} value={option.value}>
                        {option.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              ) : (
                <Input
                  id={`edit-attr-${field.key}`}
                  value={attributes[field.key] ?? ""}
                  onChange={(e) =>
                    setAttributes((prev) => ({
                      ...prev,
                      [field.key]: e.target.value,
                    }))
                  }
                  placeholder={field.placeholder}
                  disabled={!canEditMetadata || saving}
                />
              )}
            </FormField>
          ))}

          <FormField label="Condition" htmlFor="edit-condition">
            <Input
              id="edit-condition"
              value={condition}
              onChange={(e) => setCondition(e.target.value)}
              disabled={!canEditMetadata || saving}
              placeholder="e.g. New, Used, Refurbished"
            />
          </FormField>

          <FormField label="Notes" htmlFor="edit-notes">
            <Textarea
              id="edit-notes"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              rows={3}
              disabled={saving}
            />
          </FormField>

          <FormField label="Reason" required>
            <Select
              value={reasonCode}
              onValueChange={(value) =>
                setReasonCode(value as StockUnitEditReason)
              }
              disabled={saving}
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {STOCK_UNIT_EDIT_REASON_OPTIONS.map((option) => (
                  <SelectItem key={option.value} value={option.value}>
                    {option.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </FormField>

          <FormField label="Explanation" htmlFor="edit-note" required>
            <Textarea
              id="edit-note"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              rows={3}
              placeholder="Why is this being corrected?"
              disabled={saving}
            />
          </FormField>
        </div>

        <DialogFooter>
          <Button
            type="button"
            variant="secondary"
            disabled={saving}
            onClick={() => onOpenChange(false)}
          >
            Cancel
          </Button>
          <Button
            type="button"
            disabled={saving}
            onClick={() => void handleSave()}
          >
            {saving ? "Saving…" : "Save changes"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

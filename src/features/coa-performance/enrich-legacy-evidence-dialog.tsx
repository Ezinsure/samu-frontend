"use client";

import { useEffect, useState } from "react";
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
import { StockSerialPicker } from "@/features/inventory/stock-serial-picker";
import {
  enrichLegacyCoaEvidence,
  type CoaPerformanceEntry,
} from "@/lib/api/coa-performance";
import {
  isValidRwandaMobile,
  normalizeRwandaMobile,
  rwandaPhoneInputProps,
} from "@/lib/validation/fields";

interface EnrichLegacyEvidenceDialogProps {
  entry: CoaPerformanceEntry | null;
  /** COA who owns the entry — serials must come from their on-hand stock. */
  holderUserId: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSaved: () => void;
}

/** Add client name/phone/serial to a legacy file-only smartphone log. */
export function EnrichLegacyEvidenceDialog({
  entry,
  holderUserId,
  open,
  onOpenChange,
  onSaved,
}: EnrichLegacyEvidenceDialogProps) {
  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [stockUnitId, setStockUnitId] = useState<string | undefined>();
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setFullName("");
    setPhone("");
    setStockUnitId(undefined);
  }, [open, entry?.id]);

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (!entry) return;
    const name = fullName.trim();
    const mobile = normalizeRwandaMobile(phone);
    if (name.length < 2) {
      toast.error("Enter the client name");
      return;
    }
    if (!isValidRwandaMobile(mobile)) {
      toast.error("Enter a valid client phone number");
      return;
    }
    if (!stockUnitId) {
      toast.error("Pick a smartphone serial from on-hand stock");
      return;
    }

    setSaving(true);
    const result = await enrichLegacyCoaEvidence(entry.id, {
      fullName: name,
      phone: mobile,
      stockUnitId,
    });
    setSaving(false);

    if (!result.ok) {
      toast.error("Could not update evidence", { description: result.error });
      return;
    }

    toast.success("Client details added to legacy evidence");
    onSaved();
    onOpenChange(false);
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Add client details</DialogTitle>
          <DialogDescription>
            Link name, phone, and an on-hand smartphone serial to this legacy
            file evidence so it appears with full client info on sold reports.
          </DialogDescription>
        </DialogHeader>
        <form className="space-y-4" onSubmit={(e) => void handleSubmit(e)}>
          <FormField label="Client name" htmlFor="legacy-client-name" required>
            <Input
              id="legacy-client-name"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder="Customer full name"
              required
            />
          </FormField>
          <FormField label="Client phone" htmlFor="legacy-client-phone" required>
            <Input
              id="legacy-client-phone"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              {...rwandaPhoneInputProps()}
              required
            />
          </FormField>
          <StockSerialPicker
            label="Smartphone serial"
            typeKey="smartphone"
            required
            holderUserId={holderUserId}
            value={stockUnitId}
            onChange={(unit) => setStockUnitId(unit?.id)}
          />
          <DialogFooter>
            <Button
              type="button"
              variant="secondary"
              onClick={() => onOpenChange(false)}
              disabled={saving}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={saving}>
              {saving ? "Saving…" : "Save details"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

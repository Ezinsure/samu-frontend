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
import {
  updateCoaEvidenceClient,
  type CoaEvidenceClient,
} from "@/lib/api/coa-performance";

interface CompleteBkClientDialogProps {
  client: CoaEvidenceClient | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSaved: () => void;
}

/** Add bank account number to an incomplete BK client row. */
export function CompleteBkClientDialog({
  client,
  open,
  onOpenChange,
  onSaved,
}: CompleteBkClientDialogProps) {
  const [accountRef, setAccountRef] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (open) setAccountRef(client?.accountRef ?? "");
  }, [open, client]);

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (!client) return;
    const trimmed = accountRef.trim();
    if (trimmed.length < 3) {
      toast.error("Enter the bank account number");
      return;
    }

    setSaving(true);
    const result = await updateCoaEvidenceClient(client.id, {
      accountRef: trimmed,
    });
    setSaving(false);

    if (!result.ok) {
      toast.error("Could not complete application", {
        description: result.error,
      });
      return;
    }

    toast.success("BK application marked complete");
    onSaved();
    onOpenChange(false);
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Complete BK application</DialogTitle>
          <DialogDescription>
            {client
              ? `Add the bank account number for ${client.fullName} to mark this log complete.`
              : "Add the bank account number."}
          </DialogDescription>
        </DialogHeader>
        <form className="space-y-4" onSubmit={(e) => void handleSubmit(e)}>
          <FormField label="Bank account number" required>
            <Input
              value={accountRef}
              onChange={(e) => setAccountRef(e.target.value)}
              placeholder="Account number"
              required
              minLength={3}
              autoFocus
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
              {saving ? "Saving…" : "Mark complete"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

"use client";

import { useState } from "react";
import { toast } from "sonner";
import { FormField } from "@/components/shared/form-field";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  FormBuilder,
  draftsToTabs,
  tabsToDrafts,
  type DraftTab,
} from "@/features/form-templates/form-builder";
import {
  createEvaluation,
  updateEvaluation,
  type EvaluationCampaign,
} from "@/lib/api/evaluations";

/** Create a new evaluation draft, or edit an existing draft's questions. */
export function EvaluationEditorDialog({
  open,
  onOpenChange,
  campaign,
  onSaved,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Pass a draft campaign (with `tabs`) to edit; null to create. */
  campaign: EvaluationCampaign | null;
  onSaved: () => void;
}) {
  const isEdit = Boolean(campaign);
  const [saving, setSaving] = useState(false);
  const [title, setTitle] = useState(campaign?.title ?? "");
  const [description, setDescription] = useState(campaign?.description ?? "");
  const [externalLink, setExternalLink] = useState(
    campaign?.externalLink ?? "",
  );
  const [tabs, setTabs] = useState<DraftTab[]>(() =>
    tabsToDrafts(campaign?.tabs, "evaluation", "Questions"),
  );

  async function handleSave() {
    if (title.trim().length < 2) {
      toast.error("Add a title for the evaluation");
      return;
    }
    const built = draftsToTabs(tabs, "evaluation");
    if (!built.tabs) {
      toast.error(built.error);
      return;
    }

    setSaving(true);
    const result = isEdit
      ? await updateEvaluation(campaign!.id, {
          title: title.trim(),
          description: description.trim() || null,
          externalLink: externalLink.trim() || null,
          tabs: built.tabs,
        })
      : await createEvaluation({
          title: title.trim(),
          description: description.trim() || undefined,
          externalLink: externalLink.trim() || undefined,
          tabs: built.tabs,
        });
    setSaving(false);

    if (!result.ok) {
      toast.error(
        isEdit ? "Could not save draft" : "Could not create evaluation",
        {
          description: result.error,
        },
      );
      return;
    }
    toast.success(isEdit ? "Draft saved" : "Draft evaluation created");
    onOpenChange(false);
    onSaved();
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] max-w-3xl overflow-y-auto">
        <DialogHeader>
          <DialogTitle>
            {isEdit ? "Edit evaluation" : "New evaluation"}
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-4">
          <FormField label="Title" htmlFor="eval-title" required>
            <Input
              id="eval-title"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Monthly service knowledge check"
            />
          </FormField>
          <FormField label="Description" htmlFor="eval-desc">
            <Textarea
              id="eval-desc"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              rows={2}
            />
          </FormField>
          <FormField
            label="Optional external form link"
            htmlFor="eval-link"
            hint="Google Form URL for WhatsApp broadcasts if needed."
          >
            <Input
              id="eval-link"
              value={externalLink}
              onChange={(e) => setExternalLink(e.target.value)}
              placeholder="https://forms.google.com/…"
            />
          </FormField>

          <div className="space-y-2 border-t border-border pt-4">
            <p className="text-sm font-medium">Questions</p>
            <FormBuilder mode="evaluation" tabs={tabs} onChange={setTabs} />
          </div>
        </div>

        <DialogFooter>
          <Button
            type="button"
            variant="secondary"
            onClick={() => onOpenChange(false)}
          >
            Cancel
          </Button>
          <Button
            type="button"
            disabled={saving}
            onClick={() => void handleSave()}
          >
            {saving ? "Saving…" : isEdit ? "Save draft" : "Create draft"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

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
  createFormTemplate,
  updateFormTemplateDraft,
  type FormTemplate,
} from "@/lib/api/form-templates";
import {
  FormBuilder,
  draftsToTabs,
  tabsToDrafts,
  type DraftTab,
} from "./form-builder";

/** Create or edit a visit form draft using the shared tabbed builder. */
export function VisitFormEditorDialog({
  open,
  onOpenChange,
  template,
  onSaved,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  template: FormTemplate | null;
  onSaved: () => void;
}) {
  const isEdit = Boolean(template);
  const [saving, setSaving] = useState(false);
  const [title, setTitle] = useState(template?.title ?? "");
  const [description, setDescription] = useState(template?.description ?? "");
  const [key, setKey] = useState(
    () => template?.key ?? `visit-${Date.now().toString(36)}`,
  );
  const [tabs, setTabs] = useState<DraftTab[]>(() =>
    tabsToDrafts(
      template?.latestVersion?.tabs ?? template?.publishedVersion?.tabs,
      "visit",
      "Branding",
    ),
  );

  async function handleSave() {
    if (title.trim().length < 2) {
      toast.error("Add a title for the visit form");
      return;
    }
    const built = draftsToTabs(tabs, "visit");
    if (!built.tabs) {
      toast.error(built.error);
      return;
    }
    setSaving(true);
    const result = isEdit
      ? await updateFormTemplateDraft(template!.id, {
          title: title.trim(),
          description: description.trim() || null,
          tabs: built.tabs,
        })
      : await createFormTemplate({
          key: key.trim() || `visit-${Date.now().toString(36)}`,
          title: title.trim(),
          description: description.trim() || undefined,
          purpose: "visit",
          tabs: built.tabs,
        });
    setSaving(false);
    if (!result.ok) {
      toast.error(
        isEdit ? "Could not save draft" : "Could not create template",
        {
          description: result.error,
        },
      );
      return;
    }
    toast.success(isEdit ? "Draft saved" : "Draft visit template created");
    onOpenChange(false);
    onSaved();
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] max-w-3xl overflow-y-auto">
        <DialogHeader>
          <DialogTitle>
            {isEdit ? "Edit visit form" : "New visit form"}
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-4">
          <FormField label="Title" htmlFor="vf-title" required>
            <Input
              id="vf-title"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="TC visit questions"
            />
          </FormField>
          {!isEdit ? (
            <FormField label="Key" htmlFor="vf-key" required>
              <Input
                id="vf-key"
                value={key}
                onChange={(e) =>
                  setKey(
                    e.target.value
                      .toLowerCase()
                      .replace(/[^a-z0-9-]+/g, "-")
                      .replace(/-+/g, "-"),
                  )
                }
                placeholder="visit-questions"
              />
            </FormField>
          ) : null}
          <FormField label="Description" htmlFor="vf-desc">
            <Textarea
              id="vf-desc"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              rows={2}
            />
          </FormField>

          <div className="border-t border-border pt-4">
            <FormBuilder mode="visit" tabs={tabs} onChange={setTabs} />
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

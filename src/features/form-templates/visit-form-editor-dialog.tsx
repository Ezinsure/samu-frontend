"use client";

import { useEffect, useState } from "react";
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
  type FormQuestion,
  type FormQuestionType,
  type FormTab,
  type FormTemplate,
} from "@/lib/api/form-templates";

type DraftQuestion = {
  key: string;
  label: string;
  type: FormQuestionType;
  required: boolean;
  optionsText: string;
};

type DraftTab = {
  key: string;
  title: string;
  questions: DraftQuestion[];
};

const QUESTION_TYPES: { value: FormQuestionType; label: string }[] = [
  { value: "yes_no", label: "Yes / No" },
  { value: "short_text", label: "Short text" },
  { value: "long_text", label: "Long text" },
  { value: "single_select", label: "Single select" },
  { value: "multi_select", label: "Multi select" },
  { value: "radio", label: "Radio" },
  { value: "checkbox", label: "Checkbox" },
];

function newQuestion(): DraftQuestion {
  return {
    key: `q-${Math.random().toString(36).slice(2, 8)}`,
    label: "",
    type: "yes_no",
    required: true,
    optionsText: "",
  };
}

function newTab(title = "New tab"): DraftTab {
  return {
    key: `tab-${Math.random().toString(36).slice(2, 8)}`,
    title,
    questions: [newQuestion()],
  };
}

function tabsFromTemplate(template?: FormTemplate | null): DraftTab[] {
  const source =
    template?.latestVersion?.tabs ?? template?.publishedVersion?.tabs;
  if (!source?.length) return [newTab("Branding")];
  return source.map((tab, ti) => ({
    key: tab.id || `tab-${ti + 1}`,
    title: tab.title,
    questions: tab.questions.map((q, qi) => ({
      key: q.id || `q-${qi + 1}`,
      label: q.label,
      type: q.type,
      required: q.required,
      optionsText: (q.options ?? []).join("\n"),
    })),
  }));
}

function buildTabs(drafts: DraftTab[]): FormTab[] | null {
  const tabs: FormTab[] = [];
  for (let ti = 0; ti < drafts.length; ti++) {
    const draft = drafts[ti]!;
    const title = draft.title.trim();
    if (!title) return null;
    const questions: FormQuestion[] = [];
    for (let qi = 0; qi < draft.questions.length; qi++) {
      const q = draft.questions[qi]!;
      const label = q.label.trim();
      if (!label) continue;
      const needsOptions =
        q.type === "single_select" ||
        q.type === "multi_select" ||
        q.type === "radio" ||
        q.type === "checkbox";
      const options = q.optionsText
        .split("\n")
        .map((o) => o.trim())
        .filter(Boolean);
      if (needsOptions && options.length < 2) return null;
      questions.push({
        id: draft.key.startsWith("tab-")
          ? `t${ti + 1}-q${qi + 1}`
          : `${draft.key}-${qi + 1}`,
        type: q.type,
        label,
        required: q.required,
        sortOrder: qi,
        ...(needsOptions ? { options } : {}),
      });
    }
    if (questions.length === 0) return null;
    tabs.push({
      id: draft.key.startsWith("tab-") ? `tab-${ti + 1}` : draft.key,
      title,
      sortOrder: ti,
      questions,
    });
  }
  return tabs.length ? tabs : null;
}

const selectClass =
  "flex h-10 w-full rounded-[var(--radius-md)] border border-border bg-surface px-3 text-sm outline-none focus-visible:ring-2 focus-visible:ring-primary-600/30";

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
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [key, setKey] = useState("");
  const [tabs, setTabs] = useState<DraftTab[]>([newTab("Branding")]);

  useEffect(() => {
    if (!open) return;
    setTitle(template?.title ?? "");
    setDescription(template?.description ?? "");
    setKey(template?.key ?? `visit-${Date.now().toString(36)}`);
    setTabs(tabsFromTemplate(template));
  }, [open, template]);

  function updateTab(index: number, patch: Partial<DraftTab>) {
    setTabs((prev) =>
      prev.map((tab, i) => (i === index ? { ...tab, ...patch } : tab)),
    );
  }

  function updateQuestion(
    tabIndex: number,
    questionIndex: number,
    patch: Partial<DraftQuestion>,
  ) {
    setTabs((prev) =>
      prev.map((tab, ti) => {
        if (ti !== tabIndex) return tab;
        return {
          ...tab,
          questions: tab.questions.map((q, qi) =>
            qi === questionIndex ? { ...q, ...patch } : q,
          ),
        };
      }),
    );
  }

  async function handleSave() {
    const built = buildTabs(tabs);
    if (!title.trim() || !built) {
      toast.error("Add a title, tab names, and at least one valid question");
      return;
    }
    setSaving(true);
    const result = isEdit
      ? await updateFormTemplateDraft(template!.id, {
          title: title.trim(),
          description: description.trim() || null,
          tabs: built,
        })
      : await createFormTemplate({
          key: key.trim() || `visit-${Date.now().toString(36)}`,
          title: title.trim(),
          description: description.trim() || undefined,
          purpose: "visit",
          tabs: built,
        });
    setSaving(false);
    if (!result.ok) {
      toast.error(isEdit ? "Could not save draft" : "Could not create template", {
        description: result.error,
      });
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

          <div className="space-y-4">
            {tabs.map((tab, tabIndex) => (
              <div
                key={tab.key}
                className="rounded-[var(--radius-md)] border border-border p-4"
              >
                <div className="mb-3 flex flex-wrap items-end gap-2">
                  <FormField
                    label={`Tab ${tabIndex + 1} title`}
                    htmlFor={`vf-tab-${tabIndex}`}
                    className="min-w-[200px] flex-1"
                    required
                  >
                    <Input
                      id={`vf-tab-${tabIndex}`}
                      value={tab.title}
                      onChange={(e) =>
                        updateTab(tabIndex, { title: e.target.value })
                      }
                    />
                  </FormField>
                  {tabs.length > 1 ? (
                    <Button
                      type="button"
                      size="sm"
                      variant="secondary"
                      onClick={() =>
                        setTabs((prev) => prev.filter((_, i) => i !== tabIndex))
                      }
                    >
                      Remove tab
                    </Button>
                  ) : null}
                </div>

                <div className="space-y-3">
                  {tab.questions.map((q, qi) => {
                    const needsOptions =
                      q.type === "single_select" ||
                      q.type === "multi_select" ||
                      q.type === "radio" ||
                      q.type === "checkbox";
                    return (
                      <div
                        key={q.key}
                        className="grid gap-2 rounded-[var(--radius-md)] bg-background p-3 sm:grid-cols-2"
                      >
                        <FormField
                          label="Question"
                          htmlFor={`vf-q-${tabIndex}-${qi}`}
                          className="sm:col-span-2"
                          required
                        >
                          <Input
                            id={`vf-q-${tabIndex}-${qi}`}
                            value={q.label}
                            onChange={(e) =>
                              updateQuestion(tabIndex, qi, {
                                label: e.target.value,
                              })
                            }
                          />
                        </FormField>
                        <FormField label="Type">
                          <select
                            className={selectClass}
                            value={q.type}
                            onChange={(e) =>
                              updateQuestion(tabIndex, qi, {
                                type: e.target.value as FormQuestionType,
                              })
                            }
                          >
                            {QUESTION_TYPES.map((opt) => (
                              <option key={opt.value} value={opt.value}>
                                {opt.label}
                              </option>
                            ))}
                          </select>
                        </FormField>
                        <FormField label="Required">
                          <select
                            className={selectClass}
                            value={q.required ? "yes" : "no"}
                            onChange={(e) =>
                              updateQuestion(tabIndex, qi, {
                                required: e.target.value === "yes",
                              })
                            }
                          >
                            <option value="yes">Yes</option>
                            <option value="no">No</option>
                          </select>
                        </FormField>
                        {needsOptions ? (
                          <FormField
                            label="Options (one per line)"
                            htmlFor={`vf-opts-${tabIndex}-${qi}`}
                            className="sm:col-span-2"
                            required
                          >
                            <Textarea
                              id={`vf-opts-${tabIndex}-${qi}`}
                              value={q.optionsText}
                              onChange={(e) =>
                                updateQuestion(tabIndex, qi, {
                                  optionsText: e.target.value,
                                })
                              }
                              rows={3}
                              placeholder={"Option A\nOption B"}
                            />
                          </FormField>
                        ) : null}
                        {tab.questions.length > 1 ? (
                          <div className="sm:col-span-2">
                            <Button
                              type="button"
                              size="sm"
                              variant="secondary"
                              onClick={() =>
                                updateTab(tabIndex, {
                                  questions: tab.questions.filter(
                                    (_, i) => i !== qi,
                                  ),
                                })
                              }
                            >
                              Remove question
                            </Button>
                          </div>
                        ) : null}
                      </div>
                    );
                  })}
                </div>

                <Button
                  type="button"
                  size="sm"
                  variant="secondary"
                  className="mt-3"
                  onClick={() =>
                    updateTab(tabIndex, {
                      questions: [...tab.questions, newQuestion()],
                    })
                  }
                >
                  Add question
                </Button>
              </div>
            ))}
          </div>

          <Button
            type="button"
            size="sm"
            variant="secondary"
            onClick={() => setTabs((prev) => [...prev, newTab()])}
          >
            Add tab
          </Button>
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

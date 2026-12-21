"use client";

import { useState } from "react";
import {
  ArrowDown,
  ArrowUp,
  Copy,
  Eye,
  Pencil,
  Plus,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";
import { FormField } from "@/components/shared/form-field";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { FormTabStep } from "@/features/visits/capture/form-tab-step";
import type { FormAnswerValue } from "@/features/visits/capture/types";
import type {
  FormQuestion,
  FormQuestionType,
  FormTab,
} from "@/lib/api/form-templates";
import { cn } from "@/lib/utils";

/**
 * Shared builder for visit forms and evaluations.
 *
 * - `visit`: tabs + questions, no answer key.
 * - `evaluation`: same, plus a correct answer (and points) per choice /
 *   yes-no question, which drives auto-grading on the server.
 *
 * Choice answers are added one at a time so they can be long paragraphs; the
 * author then marks which one(s) are correct once all answers exist.
 */
export type BuilderMode = "visit" | "evaluation";

export type DraftQuestion = {
  key: string;
  label: string;
  type: FormQuestionType;
  required: boolean;
  options: string[];
  /** Text typed for the next answer but not yet added. */
  optionDraft: string;
  /** Correct answer(s): option labels, or "yes"/"no" for yes_no. */
  correct: string[];
  points: number;
};

export type DraftTab = {
  key: string;
  title: string;
  questions: DraftQuestion[];
};

const CHOICE_TYPES: FormQuestionType[] = [
  "single_select",
  "multi_select",
  "radio",
  "checkbox",
];
const MULTI_TYPES: FormQuestionType[] = ["multi_select", "checkbox"];

const isChoice = (t: FormQuestionType) => CHOICE_TYPES.includes(t);
const isMulti = (t: FormQuestionType) => MULTI_TYPES.includes(t);

const TYPE_LABELS: Record<FormQuestionType, string> = {
  single_select: "Multiple choice (one answer)",
  multi_select: "Multiple choice (several answers)",
  radio: "Single choice (radio)",
  checkbox: "Several choices (checkboxes)",
  yes_no: "Yes / No",
  short_text: "Short text",
  long_text: "Long text",
};

const TYPES_BY_MODE: Record<BuilderMode, FormQuestionType[]> = {
  visit: [
    "yes_no",
    "short_text",
    "long_text",
    "single_select",
    "multi_select",
    "radio",
    "checkbox",
  ],
  evaluation: [
    "single_select",
    "multi_select",
    "yes_no",
    "short_text",
    "long_text",
  ],
};

function uid(prefix: string) {
  return `${prefix}-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
}

export function newQuestion(mode: BuilderMode): DraftQuestion {
  return {
    key: uid("q"),
    label: "",
    type: mode === "evaluation" ? "single_select" : "yes_no",
    required: true,
    options: [],
    optionDraft: "",
    correct: [],
    points: 1,
  };
}

export function newTab(mode: BuilderMode, title = "Tab 1"): DraftTab {
  return { key: uid("tab"), title, questions: [newQuestion(mode)] };
}

/** Load saved tabs into editable drafts (keeps ids so edits stay stable). */
export function tabsToDrafts(
  tabs: FormTab[] | undefined | null,
  mode: BuilderMode,
  fallbackTitle: string,
): DraftTab[] {
  if (!tabs?.length) return [newTab(mode, fallbackTitle)];
  return [...tabs]
    .sort((a, b) => a.sortOrder - b.sortOrder)
    .map((tab) => ({
      key: tab.id,
      title: tab.title,
      questions: [...tab.questions]
        .sort((a, b) => a.sortOrder - b.sortOrder)
        .map((q) => ({
          key: q.id,
          label: q.label,
          type: q.type,
          required: q.required,
          options: q.options ?? [],
          optionDraft: "",
          correct: q.correctOptions?.length
            ? q.correctOptions
            : q.correctOption
              ? [q.correctOption]
              : [],
          points: q.points ?? 1,
        })),
    }));
}

type BuildResult =
  { tabs: FormTab[]; error?: undefined } | { tabs?: undefined; error: string };

/**
 * Convert drafts to API tabs. `strict` returns the first problem as a
 * human-readable error; non-strict (used for preview) silently skips
 * incomplete questions.
 */
export function draftsToTabs(
  drafts: DraftTab[],
  mode: BuilderMode,
  strict = true,
): BuildResult {
  const tabs: FormTab[] = [];
  for (let ti = 0; ti < drafts.length; ti++) {
    const draft = drafts[ti]!;
    const tabTitle = draft.title.trim();
    if (!tabTitle && strict) return { error: `Tab ${ti + 1} needs a name` };

    const questions: FormQuestion[] = [];
    for (let qi = 0; qi < draft.questions.length; qi++) {
      const q = draft.questions[qi]!;
      const where = `${tabTitle || `Tab ${ti + 1}`} · question ${qi + 1}`;
      const label = q.label.trim();
      const choice = isChoice(q.type);

      if (!label) {
        // A completely blank row is ignored; a half-filled one is an error.
        if (strict && (q.options.length > 0 || q.optionDraft.trim())) {
          return { error: `${where}: add the question text` };
        }
        continue;
      }

      if (strict && q.optionDraft.trim()) {
        return {
          error: `${where}: click "Add answer" for the text you typed (or clear it)`,
        };
      }
      if (choice && q.options.length < 2) {
        if (strict) return { error: `${where}: add at least two answers` };
        continue;
      }

      const built: FormQuestion = {
        id: q.key,
        type: q.type,
        label,
        required: q.required,
        sortOrder: questions.length,
        ...(choice ? { options: q.options } : {}),
      };

      if (mode === "evaluation") {
        const needsKey = choice || q.type === "yes_no";
        if (needsKey) {
          const valid = q.correct.filter((c) =>
            choice ? q.options.includes(c) : c === "yes" || c === "no",
          );
          if (valid.length === 0) {
            if (strict) {
              return {
                error: `${where}: choose the correct answer${isMulti(q.type) ? "(s)" : ""}`,
              };
            }
          } else if (isMulti(q.type)) {
            built.correctOptions = valid;
            built.points = q.points;
          } else {
            built.correctOption = valid[0];
            built.points = q.points;
          }
        }
      }
      questions.push(built);
    }

    if (questions.length === 0) {
      if (strict)
        return {
          error: `${tabTitle || `Tab ${ti + 1}`} needs at least one question`,
        };
      continue;
    }
    tabs.push({
      id: draft.key,
      title: tabTitle || `Tab ${ti + 1}`,
      sortOrder: tabs.length,
      questions,
    });
  }
  if (tabs.length === 0) return { error: "Add at least one question" };
  return { tabs };
}

function move<T>(list: T[], from: number, to: number): T[] {
  if (to < 0 || to >= list.length) return list;
  const next = [...list];
  const [item] = next.splice(from, 1);
  next.splice(to, 0, item!);
  return next;
}

const selectClass =
  "flex h-10 w-full rounded-[var(--radius-md)] border border-border bg-surface px-3 text-sm outline-none focus-visible:ring-2 focus-visible:ring-primary-600/30";

export function FormBuilder({
  mode,
  tabs,
  onChange,
}: {
  mode: BuilderMode;
  tabs: DraftTab[];
  onChange: (tabs: DraftTab[]) => void;
}) {
  const [active, setActive] = useState(0);
  const [previewing, setPreviewing] = useState(false);
  const [previewAnswers, setPreviewAnswers] = useState<
    Record<string, FormAnswerValue>
  >({});

  const activeIndex = Math.min(active, tabs.length - 1);
  const tab = tabs[activeIndex]!;
  const isEval = mode === "evaluation";

  function patchTab(patch: Partial<DraftTab>) {
    onChange(tabs.map((t, i) => (i === activeIndex ? { ...t, ...patch } : t)));
  }

  function patchQuestion(qi: number, patch: Partial<DraftQuestion>) {
    patchTab({
      questions: tab.questions.map((q, i) =>
        i === qi ? { ...q, ...patch } : q,
      ),
    });
  }

  function changeType(qi: number, type: FormQuestionType) {
    const q = tab.questions[qi]!;
    // Keep the answer key valid for the new type.
    let correct = q.correct;
    if (type === "yes_no")
      correct = correct.filter((c) => c === "yes" || c === "no").slice(0, 1);
    else if (isChoice(type)) {
      correct = correct.filter((c) => q.options.includes(c));
      if (!isMulti(type)) correct = correct.slice(0, 1);
    } else correct = [];
    patchQuestion(qi, { type, correct });
  }

  function addAnswer(qi: number) {
    const q = tab.questions[qi]!;
    const text = q.optionDraft.trim();
    if (!text) {
      toast.error("Type an answer first");
      return;
    }
    if (q.options.includes(text)) {
      toast.error("That answer is already added");
      return;
    }
    patchQuestion(qi, { options: [...q.options, text], optionDraft: "" });
  }

  function removeAnswer(qi: number, oi: number) {
    const q = tab.questions[qi]!;
    const removed = q.options[oi]!;
    patchQuestion(qi, {
      options: q.options.filter((_, i) => i !== oi),
      correct: q.correct.filter((c) => c !== removed),
    });
  }

  function toggleCorrect(qi: number, value: string) {
    const q = tab.questions[qi]!;
    if (isMulti(q.type)) {
      patchQuestion(qi, {
        correct: q.correct.includes(value)
          ? q.correct.filter((c) => c !== value)
          : [...q.correct, value],
      });
    } else {
      patchQuestion(qi, { correct: [value] });
    }
  }

  const types = TYPES_BY_MODE[mode];
  const preview = previewing ? draftsToTabs([tab], mode, false) : null;

  return (
    <div className="space-y-4">
      {/* Tab strip */}
      <div className="flex flex-wrap items-center gap-2">
        {tabs.map((t, i) => (
          <button
            key={t.key}
            type="button"
            onClick={() => {
              setActive(i);
              setPreviewing(false);
            }}
            className={cn(
              "rounded-full border px-3 py-1.5 text-sm transition-colors",
              i === activeIndex
                ? "border-primary-600 bg-primary-600 text-foreground-on-primary"
                : "border-border bg-surface text-foreground-secondary hover:bg-background",
            )}
          >
            {t.title.trim() || `Tab ${i + 1}`}
            <span className="ml-1.5 text-xs opacity-70">
              {t.questions.length}
            </span>
          </button>
        ))}
        <Button
          type="button"
          size="sm"
          variant="secondary"
          disabled={tabs.length >= 20}
          onClick={() => {
            onChange([...tabs, newTab(mode, `Tab ${tabs.length + 1}`)]);
            setActive(tabs.length);
            setPreviewing(false);
          }}
        >
          <Plus className="mr-1 h-4 w-4" /> Add tab
        </Button>
      </div>

      {/* Active tab header */}
      <div className="flex flex-wrap items-end gap-2">
        <FormField
          label="Tab name"
          htmlFor="fb-tab-title"
          required
          className="min-w-[220px] flex-1"
        >
          <Input
            id="fb-tab-title"
            value={tab.title}
            onChange={(e) => patchTab({ title: e.target.value })}
          />
        </FormField>
        <Button
          type="button"
          size="sm"
          variant="secondary"
          disabled={activeIndex === 0}
          onClick={() => {
            onChange(move(tabs, activeIndex, activeIndex - 1));
            setActive(activeIndex - 1);
          }}
          aria-label="Move tab left"
        >
          <ArrowUp className="h-4 w-4 -rotate-90" />
        </Button>
        <Button
          type="button"
          size="sm"
          variant="secondary"
          disabled={activeIndex === tabs.length - 1}
          onClick={() => {
            onChange(move(tabs, activeIndex, activeIndex + 1));
            setActive(activeIndex + 1);
          }}
          aria-label="Move tab right"
        >
          <ArrowDown className="h-4 w-4 -rotate-90" />
        </Button>
        <Button
          type="button"
          size="sm"
          variant="secondary"
          onClick={() => setPreviewing((p) => !p)}
        >
          {previewing ? (
            <>
              <Pencil className="mr-1 h-4 w-4" /> Back to editing
            </>
          ) : (
            <>
              <Eye className="mr-1 h-4 w-4" /> Preview tab
            </>
          )}
        </Button>
        {tabs.length > 1 ? (
          <Button
            type="button"
            size="sm"
            variant="secondary"
            onClick={() => {
              onChange(tabs.filter((_, i) => i !== activeIndex));
              setActive(Math.max(0, activeIndex - 1));
            }}
          >
            <Trash2 className="mr-1 h-4 w-4" /> Remove tab
          </Button>
        ) : null}
      </div>

      {previewing ? (
        <div className="rounded-[var(--radius-md)] border border-dashed border-border p-4">
          <p className="mb-3 text-xs font-medium uppercase tracking-wide text-foreground-muted">
            Preview — what agents{mode === "visit" ? " and coordinators" : ""}{" "}
            will see
          </p>
          {preview?.tabs ? (
            <FormTabStep
              tab={preview.tabs[0]!}
              answers={previewAnswers}
              onChange={(id, value) =>
                setPreviewAnswers((prev) => ({ ...prev, [id]: value }))
              }
            />
          ) : (
            <p className="text-sm text-foreground-secondary">
              Nothing to preview yet — finish at least one question on this tab.
            </p>
          )}
        </div>
      ) : (
        <div className="space-y-3">
          {tab.questions.map((q, qi) => {
            const choice = isChoice(q.type);
            const keyed = isEval && (choice || q.type === "yes_no");
            const typeOptions = types.includes(q.type)
              ? types
              : [...types, q.type];
            return (
              <div
                key={q.key}
                className="space-y-3 rounded-[var(--radius-md)] border border-border p-3"
              >
                <div className="flex flex-wrap items-start gap-2">
                  <FormField
                    label={`Question ${qi + 1}`}
                    htmlFor={`fb-q-${q.key}`}
                    required
                    className="min-w-[220px] flex-1"
                  >
                    <Input
                      id={`fb-q-${q.key}`}
                      value={q.label}
                      onChange={(e) =>
                        patchQuestion(qi, { label: e.target.value })
                      }
                    />
                  </FormField>
                  <div className="mt-6 flex shrink-0 gap-1">
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      disabled={qi === 0}
                      aria-label="Move question up"
                      onClick={() =>
                        patchTab({ questions: move(tab.questions, qi, qi - 1) })
                      }
                    >
                      <ArrowUp className="h-4 w-4" />
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      disabled={qi === tab.questions.length - 1}
                      aria-label="Move question down"
                      onClick={() =>
                        patchTab({ questions: move(tab.questions, qi, qi + 1) })
                      }
                    >
                      <ArrowDown className="h-4 w-4" />
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      aria-label="Duplicate question"
                      onClick={() => {
                        const copy = { ...q, key: uid("q") };
                        const next = [...tab.questions];
                        next.splice(qi + 1, 0, copy);
                        patchTab({ questions: next });
                      }}
                    >
                      <Copy className="h-4 w-4" />
                    </Button>
                    {tab.questions.length > 1 ? (
                      <Button
                        type="button"
                        size="sm"
                        variant="ghost"
                        aria-label="Remove question"
                        onClick={() =>
                          patchTab({
                            questions: tab.questions.filter((_, i) => i !== qi),
                          })
                        }
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    ) : null}
                  </div>
                </div>

                <div className="flex flex-wrap items-end gap-4">
                  <FormField
                    label="Type"
                    htmlFor={`fb-type-${q.key}`}
                    className="min-w-[240px]"
                  >
                    <select
                      id={`fb-type-${q.key}`}
                      className={selectClass}
                      value={q.type}
                      onChange={(e) =>
                        changeType(qi, e.target.value as FormQuestionType)
                      }
                    >
                      {typeOptions.map((t) => (
                        <option key={t} value={t}>
                          {TYPE_LABELS[t]}
                        </option>
                      ))}
                    </select>
                  </FormField>
                  <label className="flex cursor-pointer items-center gap-2 pb-2 text-sm">
                    <Checkbox
                      checked={q.required}
                      onCheckedChange={(v) =>
                        patchQuestion(qi, { required: v === true })
                      }
                    />
                    Required
                  </label>
                  {keyed ? (
                    <FormField
                      label="Points"
                      htmlFor={`fb-pts-${q.key}`}
                      className="w-24"
                    >
                      <Input
                        id={`fb-pts-${q.key}`}
                        type="number"
                        min={1}
                        max={100}
                        value={q.points}
                        onChange={(e) =>
                          patchQuestion(qi, {
                            points: Math.min(
                              100,
                              Math.max(1, Number(e.target.value) || 1),
                            ),
                          })
                        }
                      />
                    </FormField>
                  ) : null}
                </div>

                {isEval && q.type === "yes_no" ? (
                  <div className="space-y-1.5">
                    <p className="text-sm font-medium">Correct answer</p>
                    <div className="flex gap-2">
                      {(["yes", "no"] as const).map((v) => (
                        <label
                          key={v}
                          className="flex cursor-pointer items-center gap-2 rounded-[var(--radius-md)] border border-border px-3 py-2 text-sm"
                        >
                          <input
                            type="radio"
                            name={`fb-yn-${q.key}`}
                            checked={q.correct[0] === v}
                            onChange={() => patchQuestion(qi, { correct: [v] })}
                          />
                          {v === "yes" ? "Yes" : "No"}
                        </label>
                      ))}
                    </div>
                  </div>
                ) : null}

                {choice ? (
                  <div className="space-y-3">
                    <FormField
                      label="Add an answer"
                      htmlFor={`fb-opt-${q.key}`}
                      hint="Type or paste one full answer (a word or a whole paragraph), then click Add answer. Repeat for each choice."
                    >
                      <Textarea
                        id={`fb-opt-${q.key}`}
                        rows={2}
                        value={q.optionDraft}
                        placeholder="Answer text…"
                        onChange={(e) =>
                          patchQuestion(qi, { optionDraft: e.target.value })
                        }
                        onKeyDown={(e) => {
                          // Ctrl/Cmd+Enter adds without leaving the keyboard.
                          if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) {
                            e.preventDefault();
                            addAnswer(qi);
                          }
                        }}
                      />
                    </FormField>
                    <Button
                      type="button"
                      size="sm"
                      variant="secondary"
                      onClick={() => addAnswer(qi)}
                    >
                      <Plus className="mr-1 h-4 w-4" /> Add answer
                    </Button>

                    {q.options.length > 0 ? (
                      <div className="space-y-2">
                        <p className="text-sm font-medium">
                          Answers ({q.options.length})
                          {isEval ? (
                            <span className="ml-2 text-xs font-normal text-foreground-muted">
                              {isMulti(q.type)
                                ? "Tick every correct answer."
                                : "Select the correct answer."}
                            </span>
                          ) : null}
                        </p>
                        {q.options.map((option, oi) => (
                          <div
                            key={`${q.key}-${oi}`}
                            className="flex gap-2 rounded-[var(--radius-md)] border border-border px-3 py-2"
                          >
                            {isEval ? (
                              <label className="flex min-w-0 flex-1 cursor-pointer items-start gap-2 text-sm">
                                {isMulti(q.type) ? (
                                  <Checkbox
                                    className="mt-0.5"
                                    checked={q.correct.includes(option)}
                                    onCheckedChange={() =>
                                      toggleCorrect(qi, option)
                                    }
                                  />
                                ) : (
                                  <input
                                    type="radio"
                                    className="mt-1 shrink-0"
                                    name={`fb-correct-${q.key}`}
                                    checked={q.correct.includes(option)}
                                    onChange={() => toggleCorrect(qi, option)}
                                  />
                                )}
                                <span className="whitespace-pre-wrap break-words">
                                  {option}
                                </span>
                              </label>
                            ) : (
                              <span className="min-w-0 flex-1 whitespace-pre-wrap break-words text-sm">
                                {option}
                              </span>
                            )}
                            <Button
                              type="button"
                              size="sm"
                              variant="ghost"
                              className="shrink-0"
                              aria-label="Remove answer"
                              onClick={() => removeAnswer(qi, oi)}
                            >
                              <Trash2 className="h-4 w-4" />
                            </Button>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <p className="text-xs text-foreground-muted">
                        No answers yet — add at least two.
                      </p>
                    )}
                  </div>
                ) : null}

                {isEval &&
                (q.type === "short_text" || q.type === "long_text") ? (
                  <p className="text-xs text-foreground-muted">
                    Free-text answers are collected but not auto-graded.
                  </p>
                ) : null}
              </div>
            );
          })}

          <Button
            type="button"
            size="sm"
            variant="secondary"
            disabled={tab.questions.length >= 100}
            onClick={() =>
              patchTab({ questions: [...tab.questions, newQuestion(mode)] })
            }
          >
            <Plus className="mr-1 h-4 w-4" /> Add question
          </Button>
        </div>
      )}
    </div>
  );
}

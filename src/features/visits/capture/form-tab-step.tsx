"use client";

import { FormField } from "@/components/shared/form-field";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import type { FormQuestion, FormTab } from "@/lib/api/form-templates";
import type { FormAnswerValue } from "./types";

interface FormTabStepProps {
  tab: FormTab;
  answers: Record<string, FormAnswerValue>;
  onChange: (questionId: string, value: FormAnswerValue) => void;
}

function sortedQuestions(tab: FormTab): FormQuestion[] {
  return [...tab.questions].sort((a, b) => a.sortOrder - b.sortOrder);
}

/** One published visit-form tab (radio / select / text / yes-no). */
export function FormTabStep({ tab, answers, onChange }: FormTabStepProps) {
  return (
    <div className="space-y-4">
      <p className="text-sm text-foreground-secondary">
        Answer the questions for this visit tab. Required fields are marked{" "}
        <span className="text-[var(--samu-danger)]">*</span>; others show
        Optional. Required answers must be completed before continuing.
      </p>
      {sortedQuestions(tab).map((question) => (
        <QuestionField
          key={question.id}
          question={question}
          value={answers[question.id]}
          onChange={(value) => onChange(question.id, value)}
        />
      ))}
    </div>
  );
}

function QuestionField({
  question,
  value,
  onChange,
}: {
  question: FormQuestion;
  value: FormAnswerValue | undefined;
  onChange: (value: FormAnswerValue) => void;
}) {
  const id = `q-${question.id}`;

  if (question.type === "yes_no") {
    const current = value === true || value === false ? value : undefined;
    return (
      <FormField
        label={question.label}
        htmlFor={id}
        required={question.required}
        showOptional={!question.required}
      >
        <div className="flex gap-2">
          {([true, false] as const).map((opt) => (
            <label
              key={String(opt)}
              className="flex cursor-pointer items-center gap-2 rounded-[var(--radius-md)] border border-border px-3 py-2 text-sm"
            >
              <input
                type="radio"
                name={id}
                checked={current === opt}
                onChange={() => onChange(opt)}
              />
              {opt ? "Yes" : "No"}
            </label>
          ))}
        </div>
      </FormField>
    );
  }

  if (question.type === "long_text") {
    return (
      <FormField
        label={question.label}
        htmlFor={id}
        required={question.required}
        showOptional={!question.required}
      >
        <Textarea
          id={id}
          value={typeof value === "string" ? value : ""}
          onChange={(e) => onChange(e.target.value)}
          required={question.required}
        />
      </FormField>
    );
  }

  if (
    question.type === "single_select" ||
    question.type === "radio"
  ) {
    const options = question.options ?? [];
    return (
      <FormField
        label={question.label}
        htmlFor={id}
        required={question.required}
        showOptional={!question.required}
      >
        <div className="space-y-2">
          {options.map((option) => (
            <label
              key={option}
              className="flex cursor-pointer items-start gap-2 rounded-[var(--radius-md)] border border-border px-3 py-2 text-sm"
            >
              <input
                type="radio"
                className="mt-1 shrink-0"
                name={id}
                checked={value === option}
                onChange={() => onChange(option)}
              />
              <span className="whitespace-pre-wrap break-words">{option}</span>
            </label>
          ))}
        </div>
      </FormField>
    );
  }

  if (question.type === "multi_select" || question.type === "checkbox") {
    const selected = Array.isArray(value) ? value : [];
    const options = question.options ?? [];
    return (
      <FormField
        label={question.label}
        htmlFor={id}
        required={question.required}
        showOptional={!question.required}
      >
        <div className="space-y-2">
          {options.map((option) => {
            const checked = selected.includes(option);
            return (
              <label
                key={option}
                className="flex cursor-pointer items-start gap-3 rounded-[var(--radius-md)] border border-border px-3 py-2 text-sm"
              >
                <Checkbox
                  className="mt-0.5"
                  checked={checked}
                  onCheckedChange={(next) => {
                    if (next === true) {
                      onChange([...selected, option]);
                    } else {
                      onChange(selected.filter((v) => v !== option));
                    }
                  }}
                />
                <span className="whitespace-pre-wrap break-words">{option}</span>
              </label>
            );
          })}
        </div>
      </FormField>
    );
  }

  // short_text default
  return (
    <FormField
      label={question.label}
      htmlFor={id}
      required={question.required}
      showOptional={!question.required}
    >
      <Input
        id={id}
        value={typeof value === "string" ? value : ""}
        onChange={(e) => onChange(e.target.value)}
        required={question.required}
      />
    </FormField>
  );
}

export function tabAnswersComplete(
  tab: FormTab,
  answers: Record<string, FormAnswerValue>,
): boolean {
  return sortedQuestions(tab).every((q) => {
    if (!q.required) return true;
    const value = answers[q.id];
    if (value === undefined || value === null || value === "") return false;
    if (Array.isArray(value) && value.length === 0) return false;
    return true;
  });
}

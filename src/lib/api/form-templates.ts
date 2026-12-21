import { apiRequest } from "@/lib/http/client";
import { runMutation, type MutationResult } from "@/lib/http/mutation";

export type FormTemplatePurpose = "visit" | "evaluation" | "attendance_meta";
export type FormTemplateStatus = "draft" | "published" | "archived";
export type FormQuestionType =
  | "short_text"
  | "long_text"
  | "single_select"
  | "multi_select"
  | "radio"
  | "checkbox"
  | "yes_no";

export interface FormQuestion {
  id: string;
  type: FormQuestionType;
  label: string;
  required: boolean;
  options?: string[];
  sortOrder: number;
  /** Present on Irembo/Admin views for evaluation grading keys. */
  correctOption?: string;
  /** Several correct answers for multi-answer questions (exact match). */
  correctOptions?: string[];
  /** Weight of this question in the evaluation score (default 1). */
  points?: number;
}

export interface FormTab {
  id: string;
  title: string;
  sortOrder: number;
  questions: FormQuestion[];
}

export interface FormTemplateVersionSummary {
  id: string;
  version: number;
  tabs: FormTab[];
  publishedAt?: string;
  createdAt: string;
}

export interface FormTemplate {
  id: string;
  key: string;
  title: string;
  description?: string;
  purpose: FormTemplatePurpose;
  ownerRole: string;
  status: FormTemplateStatus;
  createdByUserId: string;
  createdAt: string;
  updatedAt: string;
  latestVersion?: FormTemplateVersionSummary;
  publishedVersion?: FormTemplateVersionSummary;
}

export function listFormTemplates(query?: {
  purpose?: FormTemplatePurpose;
  status?: FormTemplateStatus;
}): Promise<FormTemplate[]> {
  return apiRequest<FormTemplate[]>("/form-templates", { query });
}

export function getPublishedFormTemplate(
  purpose: FormTemplatePurpose,
): Promise<FormTemplate | null> {
  return apiRequest<FormTemplate | null>(
    `/form-templates/published/${purpose}`,
  );
}

export function createFormTemplate(input: {
  key: string;
  title: string;
  description?: string;
  purpose: FormTemplatePurpose;
  tabs: FormTab[];
}): Promise<MutationResult<FormTemplate>> {
  return runMutation(() =>
    apiRequest<FormTemplate>("/form-templates", {
      method: "POST",
      body: input,
    }),
  );
}

export function getFormTemplate(id: string): Promise<FormTemplate> {
  return apiRequest<FormTemplate>(
    `/form-templates/${encodeURIComponent(id)}`,
  );
}

export function updateFormTemplateDraft(
  id: string,
  input: {
    title?: string;
    description?: string | null;
    tabs?: FormTab[];
  },
): Promise<MutationResult<FormTemplate>> {
  return runMutation(() =>
    apiRequest<FormTemplate>(`/form-templates/${encodeURIComponent(id)}`, {
      method: "PATCH",
      body: input,
    }),
  );
}

export function publishFormTemplate(
  id: string,
): Promise<MutationResult<FormTemplate>> {
  return runMutation(() =>
    apiRequest<FormTemplate>(
      `/form-templates/${encodeURIComponent(id)}/publish`,
      { method: "POST" },
    ),
  );
}

/** Deactivate a draft or published template (status → archived). */
export function archiveFormTemplate(
  id: string,
): Promise<MutationResult<FormTemplate>> {
  return runMutation(() =>
    apiRequest<FormTemplate>(
      `/form-templates/${encodeURIComponent(id)}/archive`,
      { method: "POST" },
    ),
  );
}

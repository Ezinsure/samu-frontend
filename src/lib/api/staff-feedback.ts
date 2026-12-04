import { apiRequest } from "@/lib/http/client";
import { apiRequestList } from "@/lib/http/list";
import { runMutation, type MutationResult } from "@/lib/http/mutation";
import type { Paginated, SessionUser } from "@/types";

export type StaffFeedbackCategory = "issue" | "suggestion" | "other";
export type StaffFeedbackStatus = "open" | "acknowledged" | "closed";

export interface StaffFeedbackItem {
  id: string;
  category: StaffFeedbackCategory;
  subject: string;
  body: string;
  status: StaffFeedbackStatus;
  createdAt: string;
  updatedAt: string;
  author: {
    id: string;
    name: string;
    email: string;
    role: string;
  };
}

export function canManageStaffFeedback(viewer?: SessionUser | null) {
  return (
    viewer?.role === "ADMIN" || viewer?.role === "OPERATIONS_MANAGER"
  );
}

export function listStaffFeedback(query: {
  page?: number;
  pageSize?: number;
  status?: StaffFeedbackStatus;
  category?: StaffFeedbackCategory;
  mine?: boolean;
} = {}): Promise<Paginated<StaffFeedbackItem>> {
  return apiRequestList<StaffFeedbackItem>("/staff-feedback", {
    query: {
      page: query.page,
      pageSize: query.pageSize,
      status: query.status,
      category: query.category,
      mine: query.mine ? "true" : undefined,
    },
  });
}

export function createStaffFeedback(input: {
  category: StaffFeedbackCategory;
  subject: string;
  body: string;
}): Promise<MutationResult<StaffFeedbackItem>> {
  return runMutation(() =>
    apiRequest<StaffFeedbackItem>("/staff-feedback", {
      method: "POST",
      body: input,
    }),
  );
}

export function updateStaffFeedbackStatus(
  id: string,
  status: StaffFeedbackStatus,
): Promise<MutationResult<StaffFeedbackItem>> {
  return runMutation(() =>
    apiRequest<StaffFeedbackItem>(
      `/staff-feedback/${encodeURIComponent(id)}/status`,
      { method: "PATCH", body: { status } },
    ),
  );
}

export function staffFeedbackCategoryLabel(category: StaffFeedbackCategory) {
  switch (category) {
    case "issue":
      return "Issue";
    case "suggestion":
      return "Suggestion";
    default:
      return "Other";
  }
}

export function staffFeedbackStatusLabel(status: StaffFeedbackStatus) {
  switch (status) {
    case "open":
      return "Open";
    case "acknowledged":
      return "Acknowledged";
    case "closed":
      return "Closed";
  }
}

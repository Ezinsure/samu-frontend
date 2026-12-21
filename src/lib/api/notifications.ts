import { apiRequest, apiRequestEnvelope } from "@/lib/http/client";
import { runMutation, type MutationResult } from "@/lib/http/mutation";

export interface AppNotification {
  id: string;
  type: string;
  title: string;
  body?: string;
  href?: string;
  meta?: unknown;
  readAt?: string;
  createdAt: string;
}

export interface NotificationsPage {
  data: AppNotification[];
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
  unreadCount: number;
}

export async function listNotifications(query: {
  page?: number;
  pageSize?: number;
  unreadOnly?: boolean;
} = {}): Promise<NotificationsPage> {
  const { data, meta } = await apiRequestEnvelope<{
    data: AppNotification[];
    meta: {
      page: number;
      pageSize: number;
      total: number;
      totalPages: number;
      unreadCount: number;
    };
  }>("/notifications", {
    query: {
      page: query.page ?? 1,
      pageSize: query.pageSize ?? 15,
      ...(query.unreadOnly ? { unreadOnly: true } : {}),
    },
  });
  return {
    data,
    page: meta.page,
    pageSize: meta.pageSize,
    total: meta.total,
    totalPages: meta.totalPages,
    unreadCount: meta.unreadCount,
  };
}

export function getUnreadNotificationCount(): Promise<{ unreadCount: number }> {
  return apiRequest<{ unreadCount: number }>("/notifications/unread-count");
}

export function markNotificationRead(
  id: string,
): Promise<MutationResult<AppNotification>> {
  return runMutation(() =>
    apiRequest<AppNotification>(
      `/notifications/${encodeURIComponent(id)}/read`,
      { method: "POST" },
    ),
  );
}

export function markAllNotificationsRead(): Promise<
  MutationResult<{ updated: number }>
> {
  return runMutation(() =>
    apiRequest<{ updated: number }>("/notifications/read-all", {
      method: "POST",
    }),
  );
}

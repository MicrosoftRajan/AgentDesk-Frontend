import { authedRequest, query } from "@/shared/api/authed";

import type { Pagination } from "./types";

/* Plan 39b: the signed-in user's own notifications. The server finds the user from the token;
nothing here names a user. Kept in memory only, never stored on the device. */

export type NotificationType =
  | "booked"
  | "rescheduled"
  | "cancelled"
  | "reminder"
  | "action_pending"
  | "completed"
  /* Plan 55c: visit change requests (backend notification_type). A patient gets confirmation_needed,
  proposal_withdrawn and reassigned; the others go to staff but are listed so the type stays complete. */
  | "change_request"
  | "change_request_decided"
  | "confirmation_needed"
  | "patient_responded"
  | "reassigned"
  | "proposal_withdrawn";

export type AppNotification = {
  id: string;
  type: NotificationType;
  title: string;
  message: string;
  isRead: boolean;
  createdAt: string;
  appointmentId: string | null;
};

export type NotificationsPage = { notifications: AppNotification[]; unreadCount: number; pagination: Pagination };

export function listNotifications(params: { unread?: boolean; page?: number; pageSize?: number } = {}): Promise<NotificationsPage> {
  return authedRequest<NotificationsPage>(
    `/api/v1/notifications${query({ unread: params.unread ? "true" : undefined, page: params.page, pageSize: params.pageSize })}`,
  );
}

export async function markNotificationRead(id: string): Promise<AppNotification> {
  return (await authedRequest<{ notification: AppNotification }>(`/api/v1/notifications/${encodeURIComponent(id)}/read`, { method: "PATCH", body: {} }))
    .notification;
}

export function markAllNotificationsRead(): Promise<{ updated: number }> {
  return authedRequest<{ updated: number }>("/api/v1/notifications/read-all", { method: "POST", body: {} });
}

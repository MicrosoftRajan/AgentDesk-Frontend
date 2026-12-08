/* Helpers for the patient's notifications (plan 39b). Clinic time is Asia/Kolkata. Pure, unit-tested. */
import type { IconName } from "@/shared/icons/paths";

import type { NotificationType } from "../api/notifications";
import { clinicNow, formatDay, formatTime } from "./clinic-time.ts";

/** "Today, 4:10 PM", "Yesterday, 9:05 AM", "Thu, 26 Nov, 4:10 PM" — in clinic time. */
export function formatNotificationTime(iso: string, now: Date): string {
  const at = clinicNow(new Date(iso));
  const time = formatTime(`${at.hour}:${at.minute}`);
  return `${formatDay(at.date, clinicNow(now).date)}, ${time}`;
}

export const NOTIFICATION_ICONS: Record<NotificationType, IconName> = {
  booked: "calendar-plus",
  rescheduled: "calendar-sync",
  cancelled: "calendar-remove",
  reminder: "bell",
  action_pending: "clock",
  completed: "check-circle",
  /* Plan 55c. */
  change_request: "bell",
  change_request_decided: "bell",
  confirmation_needed: "clock",
  patient_responded: "bell",
  reassigned: "calendar-sync",
  proposal_withdrawn: "calendar-remove",
};

/** The icon for a notification. A type this app version doesn't know yet (a newer server) gets the bell. */
export function notificationIcon(type: string): IconName {
  return Object.prototype.hasOwnProperty.call(NOTIFICATION_ICONS, type) ? NOTIFICATION_ICONS[type as NotificationType] : "bell";
}

/** The bell's label for screen readers, and the badge text (never more than "99+"). */
export function unreadLabel(count: number): { badge: string | null; a11y: string } {
  if (count <= 0) return { badge: null, a11y: "Notifications" };
  return { badge: count > 99 ? "99+" : String(count), a11y: `Notifications, ${count} unread` };
}

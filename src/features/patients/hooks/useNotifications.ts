import { useCallback } from "react";

import { useRemoteData, type Remote } from "@/shared/hooks/useRemoteData";
import { useLiveEvent } from "@/shared/live/LiveProvider";

import { listNotifications, type NotificationsPage } from "../api/notifications";

/* Plan 39b. Memory only. Refetches when the server says this user's notifications changed (a new
one after a completed visit, or read on another device) and after every reconnect. */

const PAGE_SIZE = 50;

export function useNotifications(unreadOnly: boolean): Remote<NotificationsPage> {
  const load = useCallback(() => listNotifications({ unread: unreadOnly, pageSize: PAGE_SIZE }), [unreadOnly]);
  const remote = useRemoteData(load);
  useLiveEvent("notifications.changed", remote.refresh);
  useLiveEvent("connected", remote.refresh);
  return remote;
}

/** The unread count for the bell. Null while unknown or on error: the bell never shows a guess. */
export function useUnreadCount(enabled: boolean): number | null {
  const load = useCallback(
    async () => (enabled ? (await listNotifications({ unread: true, pageSize: 1 })).unreadCount : null),
    [enabled],
  );
  const remote = useRemoteData(load);
  useLiveEvent("notifications.changed", remote.refresh);
  useLiveEvent("connected", remote.refresh);
  return remote.status === "ready" ? remote.data : null;
}

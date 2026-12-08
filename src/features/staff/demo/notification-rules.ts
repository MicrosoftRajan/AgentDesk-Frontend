/* Sample notifications for the Doctor workspace (plan 38f). Development demo mode only: pure
functions over the Doctor sample store. The backend has a notifications table but no API, so real
notifications aren't shown anywhere yet. Marking read changes only this in-memory store. */
import type { Done, Refusal } from "./rules.ts";
import type { SampleNotification, StaffDemoState } from "./types.ts";

export function notificationsOf(state: StaffDemoState): readonly SampleNotification[] {
  return [...(state.notifications ?? [])].sort((a, b) => b.at.localeCompare(a.at));
}

export function unreadCount(state: StaffDemoState): number {
  return (state.notifications ?? []).filter((n) => !n.read).length;
}

export function markRead(state: StaffDemoState, id: string): Done | Refusal {
  const list = state.notifications ?? [];
  const target = list.find((n) => n.id === id);
  if (!target) return { ok: false, code: "NOT_FOUND", message: "That notification no longer exists." };
  if (target.read) return { ok: true, state };
  return { ok: true, state: { ...state, notifications: list.map((n) => (n.id === id ? { ...n, read: true } : n)) } };
}

/** Returns the same state when nothing was unread, so subscribers aren't notified for nothing. */
export function markAllRead(state: StaffDemoState): Done {
  const list = state.notifications ?? [];
  if (!list.some((n) => !n.read)) return { ok: true, state };
  return { ok: true, state: { ...state, notifications: list.map((n) => (n.read ? n : { ...n, read: true })) } };
}

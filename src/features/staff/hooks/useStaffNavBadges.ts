import { unreadCount } from "../demo/notification-rules";
import type { StaffWorkspaceRole } from "../nav";
import { useDoctorDemoState } from "./useDoctorDemo";
import { useActor, useStaffDemoState } from "./useStaffDemo";

/** Demo-only nav counts, keyed by nav item key (all 0 when demo mode is off). Plan 36b: every pending
request, on Approvals. Plan 36c: only this receptionist's own pending requests, on Requests. Plan 38f:
unread sample notifications in the doctor's own store. Moved out of the sidebar in plan 52. */
export function useStaffNavBadges(role: StaffWorkspaceRole): Record<string, number> {
  const demo = useStaffDemoState();
  // Only the id is used, for the receptionist's own count; doctors have neither badge.
  const actor = useActor(role === "admin" ? "admin" : "receptionist");
  const pending = demo && role === "admin" ? demo.requests.filter((r) => r.status === "pending").length : 0;
  const mine =
    demo && actor && role === "receptionist"
      ? demo.requests.filter((r) => r.status === "pending" && r.requestedBy.userId === actor.userId).length
      : 0;
  const doctorDemoState = useDoctorDemoState();
  const doctorStore = role === "doctor" ? doctorDemoState : null;
  const unread = doctorStore ? unreadCount(doctorStore) : 0;
  return { approvals: pending, requests: mine, notifications: unread };
}

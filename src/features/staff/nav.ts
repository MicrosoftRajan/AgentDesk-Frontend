import type { IconName } from "@/shared/icons/paths";

/* Navigation for the Admin, Receptionist (plans 34, 35) and Doctor (plan 38) workspaces. One list per role drives the
sidebar, the icon rail, the phone tabs and page titles. Only screens that exist are listed:
features without a screen or an API (AI, approvals, notifications) are hidden, not shown as
"Soon". This decides what the app shows; the server still checks the role on every request. */

export type FrontDeskRole = "admin" | "receptionist";

/** Every role with a staff workspace shell. Plan 38 adds the doctor; front-desk-only screens keep `FrontDeskRole`. */
export type StaffWorkspaceRole = FrontDeskRole | "doctor";

export type StaffHref =
  | "/staff/admin"
  | "/staff/admin/appointments"
  | "/staff/admin/patients"
  | "/staff/admin/doctors"
  | "/staff/admin/approvals"
  | "/staff/admin/staff"
  | "/staff/admin/visit-changes"
  | "/staff/receptionist"
  | "/staff/receptionist/appointments"
  | "/staff/receptionist/patients"
  | "/staff/receptionist/doctors"
  | "/staff/receptionist/requests"
  | "/staff/doctor"
  | "/staff/doctor/appointments"
  | "/staff/doctor/patients"
  | "/staff/doctor/schedule"
  | "/staff/doctor/notifications"
  | "/staff/doctor/requests"
  | "/staff/doctor/profile";

export type StaffNavGroup = "overview" | "clinic";

export type StaffNavItem = {
  key: string;
  label: string;
  icon: IconName;
  href: StaffHref;
  group: StaffNavGroup;
  /** Shown to admins only. Receptionist lists must never contain one (tested). */
  adminOnly?: boolean;
  /** Plan 38f: false keeps the item out of the phone tab bar (at most five tabs); it stays in the sidebar and the profile menu. */
  phoneTab?: false;
};

export const staffNav = {
  admin: [
    { key: "dashboard", label: "Dashboard", icon: "overview", href: "/staff/admin", group: "overview" },
    { key: "appointments", label: "Appointments", icon: "calendar", href: "/staff/admin/appointments", group: "clinic" },
    { key: "patients", label: "Patients", icon: "users", href: "/staff/admin/patients", group: "clinic" },
    { key: "doctors", label: "Doctors", icon: "doctor", href: "/staff/admin/doctors", group: "clinic" },
    /* Plan 40: staff accounts. Not a phone tab (the bar holds at most five); on phones it's in the profile menu. */
    { key: "staff", label: "Staff", icon: "team", href: "/staff/admin/staff", group: "clinic", adminOnly: true, phoneTab: false },
    /* Plan 55c: doctors' "can't attend" requests (real API). Sidebar and profile menu only. */
    { key: "visitChanges", label: "Visit changes", icon: "calendar-sync", href: "/staff/admin/visit-changes", group: "clinic", adminOnly: true, phoneTab: false },
  ],
  receptionist: [
    { key: "dashboard", label: "Dashboard", icon: "overview", href: "/staff/receptionist", group: "overview" },
    { key: "appointments", label: "Appointments", icon: "calendar", href: "/staff/receptionist/appointments", group: "clinic" },
    { key: "patients", label: "Patients", icon: "users", href: "/staff/receptionist/patients", group: "clinic" },
    { key: "doctors", label: "Doctors", icon: "doctor", href: "/staff/receptionist/doctors", group: "clinic" },
  ],
  /* Plan 38: the doctor's own workspace. Items are added as each sub-plan ships (38b–38f). No
  front-desk items (booking, registration, doctor directory) and no admin items, ever (tested). */
  doctor: [
    { key: "overview", label: "Overview", icon: "overview", href: "/staff/doctor", group: "overview" },
    { key: "appointments", label: "Appointments", icon: "calendar", href: "/staff/doctor/appointments", group: "clinic" },
    { key: "patients", label: "Patients", icon: "users", href: "/staff/doctor/patients", group: "clinic" },
    { key: "schedule", label: "Schedule", icon: "clock", href: "/staff/doctor/schedule", group: "clinic" },
    /* Plan 55c: the doctor's own "can't attend" requests. Not a phone tab; reached from a visit too. */
    { key: "myRequests", label: "My requests", icon: "calendar-sync", href: "/staff/doctor/requests", group: "clinic", phoneTab: false },
    { key: "profile", label: "Profile", icon: "user", href: "/staff/doctor/profile", group: "clinic", phoneTab: false },
  ],
} as const satisfies Record<StaffWorkspaceRole, readonly StaffNavItem[]>;

/** Items shown only in development demo mode (sample data). Plan 36b: admins get the Approval
Center; receptionists never do. Plan 36c: receptionists get My Requests; admins don't. The shell passes `withDemo` from STAFF_DEMO_MODE; this file stays free of
the demo module, so Node tests can import it. */
export const demoNav = {
  admin: [
    { key: "approvals", label: "Approvals", icon: "check-circle", href: "/staff/admin/approvals", group: "clinic", adminOnly: true },
  ],
  receptionist: [
    { key: "requests", label: "Requests", icon: "send", href: "/staff/receptionist/requests", group: "clinic" },
  ],
  /* Plan 38f: sample notifications. Plan 39-fix: no AgentDesk AI item: doctors have no approval queue
  (only the admin decides AI requests); their AI is "Ask AI" on a patient's profile (39e). */
  doctor: [
    { key: "notifications", label: "Notifications", icon: "bell", href: "/staff/doctor/notifications", group: "clinic", phoneTab: false },
  ],
} as const satisfies Record<StaffWorkspaceRole, readonly StaffNavItem[]>;

/** Sidebar group headings. Admin shows them (plan 35 D1); the receptionist sidebar stays a plain list. */
export const NAV_GROUPS: Record<StaffWorkspaceRole, readonly { key: StaffNavGroup; label: string }[]> = {
  admin: [
    { key: "overview", label: "Overview" },
    { key: "clinic", label: "Clinic Management" },
  ],
  receptionist: [
    { key: "overview", label: "" },
    { key: "clinic", label: "" },
  ],
  doctor: [
    { key: "overview", label: "" },
    { key: "clinic", label: "" },
  ],
};

/** The role's nav items. `withDemo` (default false) adds the demo-only items after the built ones. */
export function navFor(role: StaffWorkspaceRole, withDemo = false): readonly StaffNavItem[] {
  return withDemo ? [...staffNav[role], ...demoNav[role]] : staffNav[role];
}

/** The nav item a path belongs to: exact match for the dashboard, prefix match for the rest. */
export function activeStaffItem(role: StaffWorkspaceRole, pathname: string, withDemo = false): StaffNavItem | undefined {
  const path = pathname.replace(/\/+$/, "") || "/";
  const items = navFor(role, withDemo);
  const home = items[0];
  if (home && path === home.href) return home;
  return items.find((item) => item !== home && (path === item.href || path.startsWith(`${item.href}/`)));
}

/** The phone tab bar's items: the role's items without `phoneTab: false`. */
export function phoneTabsFor(role: StaffWorkspaceRole, withDemo = false): readonly StaffNavItem[] {
  return navFor(role, withDemo).filter((item) => item.phoneTab !== false);
}

/** Plan 52: the role's items that are not phone tabs. The tablet bar and desktop navbar list them under "More". */
export function overflowFor(role: StaffWorkspaceRole, withDemo = false): readonly StaffNavItem[] {
  return navFor(role, withDemo).filter((item) => item.phoneTab === false);
}

export function staffPageTitle(role: StaffWorkspaceRole, pathname: string, withDemo = false): string {
  return activeStaffItem(role, pathname, withDemo)?.label ?? "Dashboard";
}

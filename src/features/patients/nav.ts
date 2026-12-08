import type { IconName } from "@/shared/icons/paths";

/* One navigation config for the sidebar, the icon rail, the bottom tabs, and page titles, so
they cannot drift apart. `soon` marks features with no backend yet (plan 27): they open an
honest "coming soon" screen. */

export type PatientNavItem = {
  key: string;
  label: string;
  icon: IconName;
  href: PatientHref;
  group: "main" | "health" | "account";
  soon?: boolean;
  /** Bottom-tab label on phones; items without one are not tabs. */
  tab?: string;
};

export type PatientHref =
  | "/patient"
  | "/patient/doctors"
  | "/patient/appointments"
  | "/patient/assistant"
  | "/patient/records"
  | "/patient/prescriptions"
  | "/patient/payments"
  | "/patient/notifications"
  | "/patient/profile"
  | "/patient/settings";

export const patientNav: readonly PatientNavItem[] = [
  { key: "overview", label: "Overview", icon: "overview", href: "/patient", group: "main", tab: "Home" },
  { key: "doctors", label: "Find Doctors", icon: "doctor", href: "/patient/doctors", group: "main", tab: "Doctors" },
  { key: "assistant", label: "AI Assistant", icon: "ai", href: "/patient/assistant", group: "main", tab: "AI" },
  {
    key: "appointments",
    label: "Appointments",
    icon: "calendar",
    href: "/patient/appointments",
    group: "main",
    tab: "Visits",
  },
  { key: "records", label: "Medical Records", icon: "records", href: "/patient/records", group: "health" },
  {
    key: "prescriptions",
    label: "Prescriptions",
    icon: "prescription",
    href: "/patient/prescriptions",
    group: "health",
  },
  { key: "payments", label: "Payments", icon: "payment", href: "/patient/payments", group: "health", soon: true },
  {
    key: "notifications",
    label: "Notifications",
    icon: "bell",
    href: "/patient/notifications",
    group: "account",
  },
  { key: "profile", label: "Profile", icon: "user", href: "/patient/profile", group: "account", tab: "Profile" },
  { key: "settings", label: "Settings", icon: "settings", href: "/patient/settings", group: "account" },
];

export const patientTabs = patientNav.filter((item) => item.tab);

/** Plan 52: the items that are not tabs. The tablet bar and desktop navbar list them under "More". */
export const patientOverflow = patientNav.filter((item) => !item.tab);

/** The nav item a path belongs to: exact match for Overview, prefix match for the rest. */
export function activeNavItem(pathname: string): PatientNavItem | undefined {
  const path = pathname.replace(/\/+$/, "") || "/";
  if (path === "/patient") return patientNav[0];
  return patientNav.find((item) => item.href !== "/patient" && (path === item.href || path.startsWith(`${item.href}/`)));
}

export function pageTitle(pathname: string): string {
  if (pathname.startsWith("/patient/info")) return "Information";
  if (pathname.startsWith("/patient/setup")) return "Profile setup";
  return activeNavItem(pathname)?.label ?? "Overview";
}

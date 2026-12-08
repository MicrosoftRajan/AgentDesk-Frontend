/* Roles, where each one lands, and who may open what. No imports, so it can be unit-tested
with Node's test runner. The role always comes from the server's auth response; nothing here
grants access on the server, which checks every request itself. */

export const USER_ROLES = ["admin", "receptionist", "doctor", "patient"] as const;
export type UserRole = (typeof USER_ROLES)[number];

export const STAFF_ROLES = ["admin", "receptionist", "doctor"] as const satisfies readonly UserRole[];

export function isUserRole(value: unknown): value is UserRole {
  return typeof value === "string" && (USER_ROLES as readonly string[]).includes(value);
}

export type WorkspacePath = "/staff/admin" | "/staff/receptionist" | "/staff/doctor" | "/patient";

/* Each role has exactly one dashboard. */
export const WORKSPACE_FOR_ROLE = {
  admin: "/staff/admin",
  receptionist: "/staff/receptionist",
  doctor: "/staff/doctor",
  patient: "/patient",
} as const satisfies Record<UserRole, WorkspacePath>;

export function workspacePath(role: UserRole): WorkspacePath {
  return WORKSPACE_FOR_ROLE[role];
}

/* True only when `role` is a known role in `allowed`. Unknown roles never get in. */
export function isAllowed(allowed: readonly UserRole[], role: unknown): role is UserRole {
  return isUserRole(role) && allowed.includes(role);
}

export const ROLE_LABELS = {
  admin: "Admin",
  receptionist: "Receptionist",
  doctor: "Doctor",
  patient: "Patient",
} as const satisfies Record<UserRole, string>;

/* Public sign-up creates patients only. Staff accounts need an invitation or an admin. */
export const PUBLIC_SIGNUP_ROLES = ["patient"] as const satisfies readonly UserRole[];
export type PublicSignupRole = (typeof PUBLIC_SIGNUP_ROLES)[number];

export function isPublicSignupRole(role: UserRole): role is PublicSignupRole {
  return (PUBLIC_SIGNUP_ROLES as readonly UserRole[]).includes(role);
}

/* The message for a role that cannot be created from the public sign-up screen, or null. */
export function restrictedRoleMessage(role: UserRole): string | null {
  if (isPublicSignupRole(role)) return null;
  if (role === "admin") return "Admin accounts are set up by AgentDesk. Ask your clinic's administrator for access.";
  return `${ROLE_LABELS[role]} accounts need an invitation from your clinic's administrator. You can sign up as a Patient here.`;
}

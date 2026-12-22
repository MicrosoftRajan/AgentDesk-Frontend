import { authedRequest, query } from "@/shared/api/authed";

import type { CreateStaffBody, StaffRole, SwitchableRole } from "../lib/team";

/* Staff accounts (plan 40). Always the real API, admin only (the server enforces it). Names and
emails are shown on screen only; nothing here is stored on the device or logged. */

export type StaffMember = {
  id: string;
  fullName: string;
  email: string;
  phone: string | null;
  role: StaffRole | "patient";
  invitePending: boolean;
  /** Plan 82: an admin has disabled this account. */
  disabled: boolean;
  emailVerified: boolean;
  doctorId: string | null;
  createdAt: string;
  /** Single record only: a doctor's visits from now on, which need moving if the doctor is disabled. */
  upcomingVisits?: number;
};

export type StaffPage = { items: StaffMember[]; page: number; pageSize: number; total: number };

export const STAFF_PAGE_SIZE = 20;

export function listStaff(q: { search?: string; role?: StaffRole; page: number; pageSize?: number }): Promise<StaffPage> {
  return authedRequest<StaffPage>(
    `/api/v1/staff${query({ search: q.search, role: q.role, page: q.page, pageSize: q.pageSize ?? STAFF_PAGE_SIZE })}`,
  );
}

export async function getStaffMember(id: string): Promise<StaffMember> {
  return (await authedRequest<{ member: StaffMember }>(`/api/v1/staff/${encodeURIComponent(id)}`)).member;
}

/** Creates the account and emails a set-password link. The admin never chooses the password. */
export async function addStaffMember(body: CreateStaffBody): Promise<StaffMember> {
  return (await authedRequest<{ member: StaffMember }>("/api/v1/staff", { method: "POST", body })).member;
}

export async function resendStaffInvite(id: string): Promise<StaffMember> {
  return (await authedRequest<{ member: StaffMember }>(`/api/v1/staff/${encodeURIComponent(id)}/resend-invite`, { method: "POST", body: {} }))
    .member;
}

/** Admin ↔ receptionist only. The person is signed out so the new role applies. */
export async function changeStaffRole(id: string, role: SwitchableRole): Promise<StaffMember> {
  return (await authedRequest<{ member: StaffMember }>(`/api/v1/staff/${encodeURIComponent(id)}/role`, { method: "PATCH", body: { role } }))
    .member;
}

/** Plan 82. Disabling signs the person out everywhere at once and keeps them out until enabled again. */
export async function setStaffDisabled(id: string, disabled: boolean): Promise<StaffMember> {
  return (
    await authedRequest<{ member: StaffMember }>(`/api/v1/staff/${encodeURIComponent(id)}/${disabled ? "disable" : "enable"}`, { method: "POST", body: {} })
  ).member;
}

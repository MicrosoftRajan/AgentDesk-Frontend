/* Staff accounts (plan 40): form rules, request body, labels and refusal messages. They mirror the
server's rules in backend/src/modules/staff/staff.validation.ts so mistakes show before sending; the
server stays the authority. No imports beyond types, so `node --test` can run it. */

export type StaffRole = "admin" | "receptionist" | "doctor";
export type SwitchableRole = "admin" | "receptionist";

export const STAFF_ROLE_OPTIONS: readonly { label: string; value: StaffRole }[] = [
  { label: "Receptionist", value: "receptionist" },
  { label: "Doctor", value: "doctor" },
  { label: "Admin", value: "admin" },
];

export const MAX_NAME = 100;
export const MAX_EMAIL = 254;
export const MAX_SPECIALIZATION = 100;
export const MAX_QUALIFICATION = 200;
export const MAX_EXPERIENCE = 80;
export const MAX_FEE = 99_999_999.99;

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE = /^\+[1-9]\d{7,13}$/;
const CONTROL = /\p{Cc}/u;
const WHOLE = /^\d{1,2}$/;
const MONEY = /^\d{1,8}(\.\d{1,2})?$/;

export type StaffFormValues = {
  fullName: string;
  email: string;
  phone: string;
  role: StaffRole | null;
  specialization: string;
  qualification: string;
  experienceYears: string;
  consultationFee: string;
};

export type StaffFormField = keyof StaffFormValues;
export type StaffFormErrors = Partial<Record<StaffFormField, string>>;

export const BLANK_STAFF_FORM: StaffFormValues = {
  fullName: "",
  email: "",
  phone: "",
  role: null,
  specialization: "",
  qualification: "",
  experienceYears: "",
  consultationFee: "",
};

export function validateStaffForm(v: StaffFormValues): StaffFormErrors {
  const e: StaffFormErrors = {};
  const name = v.fullName.trim();
  if (!name) e.fullName = "Enter their full name";
  else if (name.length > MAX_NAME) e.fullName = `Use ${MAX_NAME} characters or fewer`;
  else if (CONTROL.test(name)) e.fullName = "Remove unusual characters from the name";

  const email = v.email.trim();
  if (!email) e.email = "Enter their work email";
  else if (email.length > MAX_EMAIL || !EMAIL.test(email)) e.email = "Enter a valid email, e.g. name@clinic.com";

  const phone = v.phone.trim();
  if (phone && !PHONE.test(phone)) e.phone = "Use international format, e.g. +919812345678";

  if (!v.role) e.role = "Choose a role";

  if (v.role === "doctor") {
    const spec = v.specialization.trim();
    if (!spec) e.specialization = "Enter the specialization";
    else if (spec.length > MAX_SPECIALIZATION) e.specialization = `Use ${MAX_SPECIALIZATION} characters or fewer`;
    const qual = v.qualification.trim();
    if (!qual) e.qualification = "Enter the qualification";
    else if (qual.length > MAX_QUALIFICATION) e.qualification = `Use ${MAX_QUALIFICATION} characters or fewer`;
    const years = v.experienceYears.trim();
    if (!WHOLE.test(years) || Number(years) > MAX_EXPERIENCE) e.experienceYears = `Enter whole years, 0 to ${MAX_EXPERIENCE}`;
    const fee = v.consultationFee.trim();
    if (!MONEY.test(fee) || Number(fee) <= 0 || Number(fee) > MAX_FEE) e.consultationFee = "Enter a fee above 0, e.g. 500";
  }
  return e;
}

export type CreateStaffBody = {
  fullName: string;
  email: string;
  phone?: string;
  role: StaffRole;
  doctor?: { specialization: string; qualification: string; experienceYears: number; consultationFee: number };
};

/** The POST /staff body: trimmed, empty phone left out, doctor details only for a doctor. Call after validating. */
export function toCreateBody(v: StaffFormValues): CreateStaffBody {
  const body: CreateStaffBody = { fullName: v.fullName.trim(), email: v.email.trim().toLowerCase(), role: v.role! };
  const phone = v.phone.trim();
  if (phone) body.phone = phone;
  if (v.role === "doctor") {
    body.doctor = {
      specialization: v.specialization.trim(),
      qualification: v.qualification.trim(),
      experienceYears: Number(v.experienceYears.trim()),
      consultationFee: Number(v.consultationFee.trim()),
    };
  }
  return body;
}

/** Server field paths ("body.doctor.consultationFee") → form fields, for 400 VALIDATION_ERROR details. */
export function fieldForPath(path: string): StaffFormField | undefined {
  const key = path.replace(/^body\./, "").replace(/^doctor\./, "");
  const known: StaffFormField[] = ["fullName", "email", "phone", "role", "specialization", "qualification", "experienceYears", "consultationFee"];
  return known.find((f) => f === key);
}

/** Plain-words messages for the server's refusal codes. */
export function staffErrorMessage(code: string, fallback: string): string {
  switch (code) {
    case "EMAIL_TAKEN":
      return "Someone already has an account with this email.";
    case "PHONE_TAKEN":
      return "Someone already has an account with this phone number.";
    case "SELF_ROLE_CHANGE":
      return "You can't change your own role. Ask another admin.";
    case "LAST_ADMIN":
      return "The clinic needs at least one admin. Make someone else an admin first.";
    case "ROLE_CHANGE_NOT_ALLOWED":
      return "Only admins and receptionists can switch roles.";
    case "SELF_DISABLE":
      return "You can't disable your own account. Ask another admin.";
    case "ACCOUNT_DISABLED":
      return "Enable this account before sending an invitation.";
    case "INVITE_NOT_PENDING":
      return "This person has already set a password.";
    case "STAFF_NOT_FOUND":
      return "This staff member no longer exists.";
    case "AUTH_INSUFFICIENT_ROLE":
      return "Only admins can manage staff.";
    default:
      return fallback;
  }
}

export type StaffStatus = { label: string; tone: "warning" | "success" | "neutral" };

export function staffStatus(member: { invitePending: boolean; disabled?: boolean }): StaffStatus {
  if (member.disabled) return { label: "Disabled", tone: "neutral" };
  return member.invitePending ? { label: "Invite sent", tone: "warning" } : { label: "Active", tone: "success" };
}

/** What an admin may do to this person's role, or why not. Mirrors the server's rules. */
export function roleChange(
  member: { id: string; role: string },
  me: { id: string },
): { allowed: true; to: SwitchableRole } | { allowed: false; reason: string } {
  if (member.id === me.id) return { allowed: false, reason: "You can't change your own role. Another admin can." };
  if (member.role === "admin") return { allowed: true, to: "receptionist" };
  if (member.role === "receptionist") return { allowed: true, to: "admin" };
  return { allowed: false, reason: "Doctor roles can't be switched. Their doctor record stays with the account." };
}

/** What disabling does, for the confirmation (plan 82). A doctor's visits stay booked, so say how many. */
export function disableWarning(member: { doctorId: string | null; upcomingVisits?: number }): string {
  const base = "They'll be signed out everywhere and can't sign in until an admin enables the account again.";
  if (!member.doctorId) return base;
  const n = member.upcomingVisits ?? 0;
  const visits = n === 0 ? "They have no upcoming visits." : n === 1 ? "Their 1 upcoming visit stays booked and needs moving." : `Their ${n} upcoming visits stay booked and need moving.`;
  return `${base} Patients won't be able to book them. ${visits}`;
}

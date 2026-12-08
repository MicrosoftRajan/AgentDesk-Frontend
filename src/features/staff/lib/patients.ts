/* Patient-directory helpers (plan 35c). Pure, so they are unit-tested. */
import type { Gender } from "../../patients/api/profile";

/** What staff screens may see of a patient. Never medical notes. */
export type StaffPatient = {
  id: string;
  fullName: string;
  phone: string;
  email: string | null;
  dateOfBirth: string;
  gender: Gender;
  address: string | null;
  /** True when the record is linked to a patient login; false for a desk-registered patient. */
  hasLogin: boolean;
  createdAt: string;
};

/** Picks the allowed fields from the server's record; anything else (medicalNotes, future fields) is dropped. */
export function toStaffPatient(raw: StaffPatient & Record<string, unknown>): StaffPatient {
  return {
    id: raw.id,
    fullName: raw.fullName,
    phone: raw.phone,
    email: raw.email ?? null,
    dateOfBirth: raw.dateOfBirth,
    gender: raw.gender,
    address: raw.address ?? null,
    hasLogin: raw.hasLogin,
    createdAt: raw.createdAt,
  };
}


/** Whole years between a birth date and a clinic date (both YYYY-MM-DD). */
export function ageOn(dateOfBirth: string, today: string): number {
  const [by, bm, bd] = dateOfBirth.split("-").map(Number) as [number, number, number];
  const [ty, tm, td] = today.split("-").map(Number) as [number, number, number];
  let age = ty - by;
  if (tm < bm || (tm === bm && td < bd)) age -= 1;
  return Math.max(0, age);
}

export function ageLabel(dateOfBirth: string, today: string): string {
  const age = ageOn(dateOfBirth, today);
  return age === 1 ? "1 yr" : `${age} yrs`;
}

export const GENDER_LABELS = { male: "Male", female: "Female", other: "Other" } as const;

/**
 * Possible duplicates for a new registration: existing patients with exactly the same phone
 * number (the search API matches phone prefixes, so exact matches are filtered here).
 */
export function samePhone<T extends { phone: string }>(results: readonly T[], phone: string): T[] {
  return results.filter((p) => p.phone === phone);
}

/** The directory's search text as the server's `q`: trimmed, at least 2 characters, otherwise none. */
export function searchTerm(text: string): string | undefined {
  const q = text.trim();
  return q.length >= 2 ? q.slice(0, 100) : undefined;
}

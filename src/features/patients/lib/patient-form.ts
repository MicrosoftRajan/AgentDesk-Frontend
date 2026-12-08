import type { Gender, PatientChanges, PatientDetails } from "../api/profile";

/* Patient details form logic (plan 28). Mirrors the server's rules so mistakes show before
sending; the server stays the authority. Pure, so it is unit-tested. */

export const EARLIEST_BIRTH_DATE = "1900-01-01";
export const MAX_NAME = 100;
export const MAX_EMAIL = 100;
export const MAX_ADDRESS = 500;
const PHONE = /^\+[1-9]\d{7,13}$/;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
// The server also rejects control characters in names.
const CONTROL = /\p{Cc}/u;

export type PatientFormValues = {
  fullName: string;
  phoneCode: string;
  phoneNumber: string;
  day: string;
  month: string;
  year: string;
  gender: Gender | null;
  email: string;
  address: string;
};

export type FieldKey = "fullName" | "phone" | "dateOfBirth" | "gender" | "email" | "address";
export type FieldErrors = Partial<Record<FieldKey, string>>;

/** "+91" + "98123 45678" → "+919812345678". Keeps a leading "+" on the code; strips spaces, dashes, brackets. */
export function normalizePhone(code: string, number: string): string {
  const digits = (s: string) => s.replace(/[\s\-().]/g, "");
  const c = digits(code).replace(/^\+?/, "+");
  return `${c}${digits(number).replace(/^0+/, "")}`;
}

/** Splits "+919812345678" back into a code and number for editing (India and the common 1–3 digit codes). */
export function splitPhone(phone: string): { phoneCode: string; phoneNumber: string } {
  if (phone.startsWith("+91") && phone.length === 13) return { phoneCode: "+91", phoneNumber: phone.slice(3) };
  const match = /^(\+\d{1,3})(\d{7,13})$/.exec(phone);
  return match ? { phoneCode: match[1]!, phoneNumber: match[2]! } : { phoneCode: "+91", phoneNumber: phone.replace(/^\+/, "") };
}

/** A real calendar date as YYYY-MM-DD, or null (31 Feb, month 13, non-numbers). */
export function toIsoDate(day: string, month: string, year: string): string | null {
  if (!/^\d{1,2}$/.test(day.trim()) || !/^\d{1,2}$/.test(month.trim()) || !/^\d{4}$/.test(year.trim())) return null;
  const [d, m, y] = [Number(day), Number(month), Number(year)];
  const date = new Date(Date.UTC(y, m - 1, d));
  if (date.getUTCFullYear() !== y || date.getUTCMonth() !== m - 1 || date.getUTCDate() !== d) return null;
  return `${String(y).padStart(4, "0")}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
}

export function splitDate(iso: string): { day: string; month: string; year: string } {
  const [year = "", month = "", day = ""] = iso.split("-");
  return { day: String(Number(day)), month: String(Number(month)), year };
}

/** Field errors for the whole form. `today` is the clinic date (YYYY-MM-DD, India time). */
export function validatePatientForm(values: PatientFormValues, today: string): FieldErrors {
  const errors: FieldErrors = {};
  const name = values.fullName.trim();
  if (!name) errors.fullName = "Enter your full name";
  else if (name.length > MAX_NAME) errors.fullName = `Use ${MAX_NAME} characters or fewer`;
  else if (CONTROL.test(name)) errors.fullName = "Remove unusual characters from the name";

  if (!values.phoneNumber.trim()) errors.phone = "Enter your phone number";
  else if (!PHONE.test(normalizePhone(values.phoneCode, values.phoneNumber)))
    errors.phone = "Enter a valid number with its country code, e.g. +91 98123 45678";

  if (!values.day.trim() && !values.month.trim() && !values.year.trim()) errors.dateOfBirth = "Enter your date of birth";
  else {
    const iso = toIsoDate(values.day, values.month, values.year);
    if (!iso) errors.dateOfBirth = "Enter a real date (day, month, 4-digit year)";
    else if (iso > today) errors.dateOfBirth = "Date of birth can't be in the future";
    else if (iso < EARLIEST_BIRTH_DATE) errors.dateOfBirth = "Check the year";
  }

  if (!values.gender) errors.gender = "Choose an option";

  const email = values.email.trim();
  if (email && (email.length > MAX_EMAIL || !EMAIL.test(email))) errors.email = "Enter a valid email or leave it empty";

  if (values.address.trim().length > MAX_ADDRESS) errors.address = `Use ${MAX_ADDRESS} characters or fewer`;
  return errors;
}

/** Valid form values as the API body. Call only when validatePatientForm returned no errors. */
export function toPatientDetails(values: PatientFormValues): PatientDetails {
  const email = values.email.trim().toLowerCase();
  const address = values.address.trim();
  return {
    fullName: values.fullName.trim(),
    phone: normalizePhone(values.phoneCode, values.phoneNumber),
    dateOfBirth: toIsoDate(values.day, values.month, values.year) ?? "",
    gender: values.gender ?? "other",
    email: email || null,
    address: address || null,
  };
}

/** Minimal PATCH body: only fields that differ; a cleared optional field becomes null. */
export function changedFields(original: PatientDetails, next: PatientDetails): PatientChanges {
  const changes: PatientChanges = {};
  (Object.keys(next) as (keyof PatientDetails)[]).forEach((key) => {
    if (next[key] !== original[key]) Object.assign(changes, { [key]: next[key] });
  });
  return changes;
}

const SERVER_FIELD: Record<string, FieldKey> = {
  fullName: "fullName",
  phone: "phone",
  dateOfBirth: "dateOfBirth",
  gender: "gender",
  email: "email",
  address: "address",
};

const SERVER_MESSAGE: Record<FieldKey, string> = {
  fullName: "The clinic couldn't accept this name",
  phone: "Enter a valid number with its country code, e.g. +91 98123 45678",
  dateOfBirth: "Check your date of birth",
  gender: "Choose an option",
  email: "Enter a valid email or leave it empty",
  address: "Check the address",
};

/** Turns a 400 VALIDATION_ERROR's details ("body.phone" or "phone") into field messages. */
export function mapServerErrors(details: readonly { path: string }[]): FieldErrors {
  const errors: FieldErrors = {};
  for (const { path } of details) {
    const field = SERVER_FIELD[path.split(".").pop() ?? ""];
    if (field) errors[field] = SERVER_MESSAGE[field];
  }
  return errors;
}

/** Form values for a new record, prefilled from the account where it has the data. */
export function initialValues(account: { fullName: string; email: string; phone: string | null }): PatientFormValues {
  return {
    fullName: account.fullName,
    ...(account.phone ? splitPhone(account.phone) : { phoneCode: "+91", phoneNumber: "" }),
    day: "",
    month: "",
    year: "",
    gender: null,
    email: account.email,
    address: "",
  };
}

/** Form values from an existing record (edit mode). */
export function valuesFromPatient(p: PatientDetails): PatientFormValues {
  return {
    fullName: p.fullName,
    ...splitPhone(p.phone),
    ...splitDate(p.dateOfBirth),
    gender: p.gender,
    email: p.email ?? "",
    address: p.address ?? "",
  };
}

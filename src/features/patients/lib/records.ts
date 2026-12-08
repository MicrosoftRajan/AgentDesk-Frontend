/* Plan 49c: pure helpers for the patient's medical records (no React, so node:test covers them).
The limits mirror the server's (backend/src/models/medical-records.ts); the server checks
everything again, including the file's real type from its first bytes. */
import { toIsoDate } from "./patient-form.ts";

export const RECORD_MAX_BYTES = 10 * 1024 * 1024;
export const RECORD_TITLE_MAX = 120;
export const RECORD_MIME_TYPES = ["application/pdf", "image/jpeg", "image/png"] as const;
export type RecordMime = (typeof RECORD_MIME_TYPES)[number];

export type RecordType = "blood_test" | "imaging" | "outside_prescription" | "discharge_summary" | "other";

export const RECORD_TYPE_OPTIONS: ReadonlyArray<{ label: string; value: RecordType }> = [
  { label: "Blood test", value: "blood_test" },
  { label: "Scan / imaging", value: "imaging" },
  { label: "Prescription from elsewhere", value: "outside_prescription" },
  { label: "Discharge summary", value: "discharge_summary" },
  { label: "Other", value: "other" },
];

export const RECORD_TYPE_LABEL: Record<RecordType, string> = Object.fromEntries(
  RECORD_TYPE_OPTIONS.map((o) => [o.value, o.label]),
) as Record<RecordType, string>;

/** What the server returns for one record: no storage key, no patient or login IDs. */
export type MedicalRecord = {
  id: string;
  title: string;
  recordType: RecordType;
  recordDate: string | null;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  uploadedAt: string;
  canDelete: boolean;
};

const BY_EXTENSION: Record<string, RecordMime> = { pdf: "application/pdf", jpg: "image/jpeg", jpeg: "image/jpeg", png: "image/png" };

/** The file's type from the picker, or from its extension when the picker doesn't say. Null when not allowed. */
export function pickedMime(file: { name: string; mimeType?: string | null }): RecordMime | null {
  const declared = (file.mimeType ?? "").toLowerCase();
  if ((RECORD_MIME_TYPES as readonly string[]).includes(declared)) return declared as RecordMime;
  if (declared === "image/jpg") return "image/jpeg";
  const ext = file.name.split(".").pop()?.toLowerCase() ?? "";
  return BY_EXTENSION[ext] ?? null;
}

/** Why a picked file can't be uploaded, or null when it can (type and size only; the server checks the bytes). */
export function pickedFileProblem(file: { name: string; size?: number | null; mimeType?: string | null }): string | null {
  if (!pickedMime(file)) return "Choose a PDF, JPG or PNG file.";
  if (file.size === 0) return "That file is empty.";
  if (file.size != null && file.size > RECORD_MAX_BYTES) return "That file is over 10 MB. Choose a smaller one.";
  return null;
}

/** A file name the server accepts: no folders, no control characters, at most 255 characters. */
export function cleanFileName(name: string): string {
  const base = name.split(/[/\\]/).pop() ?? "";
  const cleaned = base.replace(/\p{Cc}/gu, "").trim().slice(0, 255);
  return cleaned || "record";
}

/** A starting title from the file name: no extension, dashes and underscores as spaces. */
export function titleFromFileName(name: string): string {
  const base = cleanFileName(name).replace(/\.[^.]+$/, "").replace(/[_-]+/g, " ").replace(/\s+/g, " ").trim();
  return base.slice(0, RECORD_TITLE_MAX);
}

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** "29 Oct 2024": a record's own date, with the year (reports can be years old). */
export function formatRecordDate(iso: string): string {
  const [y, m, d] = iso.slice(0, 10).split("-").map(Number);
  return `${d} ${MONTHS[(m ?? 1) - 1]} ${y}`;
}

/** "820 KB", "3.4 MB". */
export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1).replace(/\.0$/, "")} MB`;
}

export type RecordFormValues = { title: string; recordType: RecordType | null; day: string; month: string; year: string };
export type RecordFormErrors = Partial<Record<"title" | "recordType" | "recordDate", string>>;

/** Field errors, and the date as YYYY-MM-DD (or null when left blank). `today` is the clinic date. */
export function validateRecordForm(values: RecordFormValues, today: string): { errors: RecordFormErrors; recordDate: string | null } {
  const errors: RecordFormErrors = {};
  const title = values.title.trim();
  if (!title) errors.title = "Give the record a title";
  else if (title.length > RECORD_TITLE_MAX) errors.title = `Use ${RECORD_TITLE_MAX} characters or fewer`;
  else if (/\p{Cc}/u.test(title)) errors.title = "Use plain text on one line";
  if (!values.recordType) errors.recordType = "Choose what kind of record this is";

  let recordDate: string | null = null;
  const anyDate = values.day.trim() || values.month.trim() || values.year.trim();
  if (anyDate) {
    recordDate = toIsoDate(values.day, values.month, values.year);
    if (!recordDate) errors.recordDate = "Enter a real date (day, month, 4-digit year), or leave it blank";
    else if (recordDate > today) errors.recordDate = "The date can't be in the future";
    else if (recordDate < "1900-01-01") errors.recordDate = "Check the year";
  }
  return { errors, recordDate };
}

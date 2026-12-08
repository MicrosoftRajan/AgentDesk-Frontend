/* Prescription drafts for the doctor's visit screen (plan 48c). Pure, unit-tested, no React.

The draft lives only in the screen's memory. Nothing here is stored on the device or logged. Only
an explicit Save sends it to the server, and only saved prescriptions are ever shown to the patient.
The limits mirror the server (backend models/prescriptions.ts, sql/007); the server still decides. */
import { clinicNow, formatVisit } from "../../patients/lib/clinic-time.ts";
import type { AppointmentStatus } from "../api/types";

export const MAX_MEDICINES = 20;
export const FIELD_MAX = 120;
export const INSTRUCTIONS_MAX = 500;
/* Same cap as the server's MAX_MEDICAL_NOTES. */
export const NOTES_MAX = 5_000;

export type Medicine = {
  medicine: string;
  dose: string;
  frequency: string;
  duration: string;
  instructions: string | null;
};

export type SavedPrescription = {
  appointmentId: string;
  visit: { date: string; startTime: string; endTime: string; status: AppointmentStatus };
  doctor: { fullName: string; specialization: string };
  savedAt: string;
  medicines: Medicine[];
};

/** One editable row. `key` is a local React key only; it is never sent. */
export type DraftRow = { key: string; medicine: string; dose: string; frequency: string; duration: string; instructions: string };
export type DraftField = Exclude<keyof DraftRow, "key">;

export const FIELD_LABELS: Record<DraftField, string> = {
  medicine: "Medicine",
  dose: "Dose",
  frequency: "How often",
  duration: "For how long",
  instructions: "Instructions (optional)",
};

let keySeq = 0;
const nextKey = () => `row-${++keySeq}`;

export function emptyRow(): DraftRow {
  return { key: nextKey(), medicine: "", dose: "", frequency: "", duration: "", instructions: "" };
}

/** The saved list as editable rows. No saved prescription → one empty row to start from. */
export function toDraft(medicines: readonly Medicine[] | null): DraftRow[] {
  if (!medicines || medicines.length === 0) return [emptyRow()];
  return medicines.map((m) => ({ key: nextKey(), ...m, instructions: m.instructions ?? "" }));
}

const clean = (s: string) => s.trim();

/** What Save sends: trimmed, blank rows left out, blank instructions as null. */
export function toPayload(rows: readonly DraftRow[]): Medicine[] {
  return rows
    .filter((r) => !isBlankRow(r))
    .map((r) => ({
      medicine: clean(r.medicine),
      dose: clean(r.dose),
      frequency: clean(r.frequency),
      duration: clean(r.duration),
      instructions: clean(r.instructions) || null,
    }));
}

export function isBlankRow(r: DraftRow): boolean {
  return [r.medicine, r.dose, r.frequency, r.duration, r.instructions].every((v) => v.trim() === "");
}

/** True when the rows would save something different from what is saved. A draft that only adds blank rows isn't a change. */
export function isDirty(rows: readonly DraftRow[] | null, saved: readonly Medicine[] | null): boolean {
  if (rows === null) return false;
  return JSON.stringify(toPayload(rows)) !== JSON.stringify(saved ?? []);
}

// eslint-disable-next-line no-control-regex
const CONTROL = /[\u0000-\u001f\u007f]/;

/** Field errors keyed by row key, then field. Empty object when the draft can be saved. */
export type DraftErrors = Record<string, Partial<Record<DraftField, string>>>;

export function validateDraft(rows: readonly DraftRow[]): { errors: DraftErrors; tooMany: boolean } {
  const errors: DraftErrors = {};
  const filled = rows.filter((r) => !isBlankRow(r));
  for (const r of filled) {
    const e: Partial<Record<DraftField, string>> = {};
    for (const f of ["medicine", "dose", "frequency", "duration"] as const) {
      const v = clean(r[f]);
      if (!v) e[f] = "Required";
      else if (v.length > FIELD_MAX) e[f] = `Up to ${FIELD_MAX} characters`;
      else if (CONTROL.test(v)) e[f] = "Use plain text on one line";
    }
    const ins = clean(r.instructions);
    if (ins.length > INSTRUCTIONS_MAX) e.instructions = `Up to ${INSTRUCTIONS_MAX} characters`;
    else if (CONTROL.test(ins)) e.instructions = "Use plain text on one line";
    if (Object.keys(e).length > 0) errors[r.key] = e;
  }
  return { errors, tooMany: filled.length > MAX_MEDICINES };
}

export function hasErrors(v: { errors: DraftErrors; tooMany: boolean }): boolean {
  return v.tooMany || Object.keys(v.errors).length > 0;
}

/**
 * Whether the consultation cards show at all. The server's `canEdit` decides editing for real
 * visits; this decides visibility, and editing for sample visits, with the same rule as the server's
 * prescriptionRefusal: in consultation (any day) or completed on the visit's own day can be edited;
 * a completed visit on an earlier day is shown read-only; anything else shows nothing.
 */
export type ConsultationPhase = "hidden" | "editable" | "readonly";

export function consultationPhase(visit: { status: AppointmentStatus; date: string }, today: string): ConsultationPhase {
  if (visit.status === "in_consultation") return "editable";
  if (visit.status === "completed") return visit.date === today ? "editable" : "readonly";
  return "hidden";
}

/** The prescription draft as the visit screen holds it: the rows, and the saved list they started from. */
export type PrescriptionDraft = { rows: DraftRow[]; base: Medicine[] | null } | null;

export function draftDirty(draft: PrescriptionDraft): boolean {
  return draft !== null && isDirty(draft.rows, draft.base);
}

/** Notes edit state: null when not editing; otherwise the text and the saved notes it started from. */
export type NotesDraft = { text: string; original: string | null } | null;

/** Dirty when the text differs from the notes it started from. */
export function notesDirty(draft: NotesDraft): boolean {
  return draft !== null && draft.text.trim() !== (draft.original ?? "").trim();
}

export const DRAFT_LABEL = "Draft — not saved";

/** "Today · 10:50 AM" for a saved time (India time). */
export function savedAtLabel(iso: string, today: string): string {
  const c = clinicNow(new Date(iso));
  return formatVisit(c.date, `${c.hour}:${c.minute}`, today);
}

/* Plan 39e: the doctor's "Ask AI" patient summary — shapes and pure helpers.
The summary comes only from the server, grounded in this doctor's record of the patient.
It is held in component memory while the panel is open and never stored on the device. There is
no sample or fallback summary anywhere in the app. */
import type { AppointmentStatus } from "../api/types";

export const SUMMARY_SECTION_ORDER = [
  "medicalHistory",
  "consultations",
  "prescriptions",
  "reportsAndObservations",
  "missingOrConflicting",
] as const;
export type SummarySection = (typeof SUMMARY_SECTION_ORDER)[number];

export const SUMMARY_SECTION_TITLES: Record<SummarySection, string> = {
  medicalHistory: "Medical history",
  consultations: "Previous consultations",
  prescriptions: "Prescriptions",
  reportsAndObservations: "Reports and observations",
  missingOrConflicting: "Missing or conflicting",
};

export type SummaryCitation = { type: "notes" } | { type: "visit"; date: string; startTime: string; status: AppointmentStatus };
export type SummaryItem = { text: string; sources: SummaryCitation[]; origin: "ai" | "record" };

export type PatientSummary = {
  sections: Record<SummarySection, SummaryItem[]>;
  coverage: { visits: number; from: string | null; to: string | null; notesIncluded: boolean };
  generatedAt: string;
  model: string;
};

/* questions (plan 99): the server can answer questions about this patient. Missing or false: no question box. */
export type PatientSummaryResponse = { summary: PatientSummary; notice: string; questions?: boolean };

/* Plan 99: an answer is lines of the record, as written. */
export type PatientAnswer = { kind: "found" | "not_found" | "refused"; message: string; items: SummaryItem[] };
export const QUESTION_MAX = 300;
/* The newest three earlier questions, oldest first. */
export const previousQuestions = (asked: readonly string[]): string[] => asked.slice(-3);

export function questionProblemText(error: { status?: number; code?: string }): string {
  if (error.status === 429) return "Too many questions. Try again in a few minutes.";
  if (error.code === "PATIENT_NOT_FOUND") return "You can only ask about patients you care for.";
  if (error.status === 503) return "Questions aren't available right now.";
  if (error.status === 400) return "This question can't be read. Write it in a different way.";
  return "The question couldn't be answered. Nothing was changed. Try again.";
}

/* What the panel shows when the request didn't produce a summary. */
export type SummaryProblem = "unavailable" | "rate_limited" | "not_found" | "failed";

export function summaryProblem(error: { status?: number; code?: string }): SummaryProblem {
  if (error.code === "AI_UNAVAILABLE" || error.status === 503) return "unavailable";
  if (error.code === "RATE_LIMITED" || error.status === 429) return "rate_limited";
  if (error.code === "PATIENT_NOT_FOUND" || error.status === 404) return "not_found";
  return "failed";
}

export const SUMMARY_PROBLEM_TEXT: Record<SummaryProblem, { title: string; description: string; retry: boolean }> = {
  unavailable: {
    title: "AI summaries aren't available yet",
    description: "This feature is pending. No summary was created.",
    retry: false,
  },
  rate_limited: {
    title: "Too many summaries",
    description: "You can ask for up to 10 summaries every 10 minutes. Try again shortly.",
    retry: true,
  },
  not_found: {
    title: "Patient not found",
    description: "You can only summarise patients you care for.",
    retry: false,
  },
  failed: {
    title: "The summary couldn't be created",
    description: "Nothing was changed. Try again.",
    retry: true,
  },
};

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

export function shortDate(date: string): string {
  const [y, m, d] = date.split("-").map(Number) as [number, number, number];
  return `${d} ${MONTHS[m - 1] ?? ""} ${y}`;
}

export function citationLabel(c: SummaryCitation): string {
  return c.type === "notes" ? "Medical notes" : `Visit ${shortDate(c.date)}`;
}

export function coverageLine(coverage: PatientSummary["coverage"]): string {
  const visits =
    coverage.visits === 0
      ? "no visits with you"
      : coverage.visits === 1 || coverage.from === coverage.to
        ? `${coverage.visits} visit${coverage.visits === 1 ? "" : "s"} with you (${shortDate(coverage.from ?? "")})`
        : `${coverage.visits} visits with you (${shortDate(coverage.from ?? "")} – ${shortDate(coverage.to ?? "")})`;
  return `Based on ${visits}${coverage.notesIncluded ? " and the medical notes" : "; no medical notes"}.`;
}

/* "Generated at 10:52" in clinic time (India). */
export function generatedAtLabel(iso: string): string {
  const time = new Intl.DateTimeFormat("en-IN", { timeZone: "Asia/Kolkata", hour: "2-digit", minute: "2-digit", hour12: false }).format(new Date(iso));
  return `Generated at ${time}`;
}

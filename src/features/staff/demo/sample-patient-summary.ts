/* Sample "Ask AI" summary for the doctor's sample patients (plan 39e follow-up). Development demo mode only.

AGENTS.md allows clearly labelled sample AI preview replies in demo mode, kept in memory and never
sent to the server. So this is NOT AI: it is built on the device from the sample visits alone, and
says so. Sample data never goes to the server or Cohere. Loaded only behind the literal demo check
(SamplePatientScreen), so production bundles never contain it. */
import { STATUS_LABELS } from "../lib/dashboard.ts";
import type { PatientSummaryResponse, SummaryCitation, SummaryItem } from "../lib/patient-summary.ts";
import type { SampleVisit } from "./types.ts";

export const SAMPLE_SUMMARY_TITLE = "Sample summary";
export const SAMPLE_SUMMARY_SUBTITLE = "Sample data, built on this device. Not AI and not a real patient.";
export const SAMPLE_SUMMARY_NOTICE = "Sample summary — made on this device from sample visits, not by AI";

const cite = (v: SampleVisit): SummaryCitation => ({ type: "visit", date: v.date, startTime: v.startTime.slice(0, 5), status: v.status });
const record = (text: string): SummaryItem => ({ text, sources: [], origin: "record" });

/** Summarises one sample patient's visits with the sample doctor. Pure; `today` is the clinic date. */
export function buildSamplePatientSummary(visits: readonly Pick<SampleVisit, "date" | "startTime" | "status" | "reason">[], today: string, now: Date): PatientSummaryResponse {
  const chronological = [...visits].sort((a, b) => (a.date + a.startTime).localeCompare(b.date + b.startTime)) as SampleVisit[];
  const past = chronological.filter((v) => v.date < today || (v.date === today && v.status !== "scheduled"));
  const upcoming = chronological.filter((v) => v.status === "scheduled" && v.date >= today);

  const consultations: SummaryItem[] = [
    ...past.slice(-6).map((v) => ({ text: `${v.reason ?? "Visit"} — ${STATUS_LABELS[v.status].toLowerCase()}.`, sources: [cite(v)], origin: "ai" as const })),
    ...upcoming.slice(0, 3).map((v) => ({ text: `Upcoming: ${v.reason ?? "visit"} is scheduled.`, sources: [cite(v)], origin: "ai" as const })),
  ];

  const missing: SummaryItem[] = [
    record("Sample data has no medical notes."),
    record("Prescriptions and lab or imaging reports aren't recorded in AgentDesk yet."),
    ...past
      .filter((v) => v.status === "no_show")
      .map((v) => ({ text: "A no-show is recorded with no follow-up outcome noted.", sources: [cite(v)], origin: "ai" as const })),
  ];
  if (chronological.length === 0) missing.unshift(record("There are no sample visits with this patient."));

  return {
    summary: {
      sections: { medicalHistory: [], consultations, prescriptions: [], reportsAndObservations: [], missingOrConflicting: missing },
      coverage: { visits: chronological.length, from: chronological[0]?.date ?? null, to: chronological.at(-1)?.date ?? null, notesIncluded: false },
      generatedAt: now.toISOString(),
      model: "sample",
    },
    notice: SAMPLE_SUMMARY_NOTICE,
  };
}

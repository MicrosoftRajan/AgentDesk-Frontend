/* Plan 71: the "Try asking" cards on an empty AgentDesk AI conversation. Generic lines only: no
patient, doctor or date is named, because screens never invent records. Each one maps to a tool the
server already gives that surface (backend/src/modules/ai/tools/specs.ts), so the reply is always a
real server reply. A tap sends the prompt like typed text. The demo engine never sees these: its
mount keeps its own sample suggestions. */
import type { Starter } from "./view-model.ts";

/** Receptionist and admin (live). */
export const STAFF_STARTERS: readonly Starter[] = [
  // list_appointments (front desk, by date)
  { icon: "calendar", title: "Today's appointments", prompt: "Show today's appointments" },
  // search_doctors → check_free_times (the server asks which doctor)
  { icon: "stethoscope", title: "Find available doctors", prompt: "Which doctors have free times today?" },
  // find_patient → list_appointments (the server asks the name)
  { icon: "users", title: "Look up a patient", prompt: "Find a patient and show their upcoming visits" },
  // propose_reschedule → a draft that becomes an approval card
  { icon: "calendar-sync", title: "Manage an appointment", prompt: "Help me reschedule an appointment" },
  // day_summary (counts by status)
  { icon: "overview", title: "Today at the clinic", prompt: "Summarize today's appointments" },
];

/** Patients (live). Their own visits only: no find_patient, no clinic summary. */
export const PATIENT_STARTERS: readonly Starter[] = [
  { icon: "stethoscope", title: "Find a doctor", prompt: "Find a cardiologist" },
  { icon: "calendar-plus", title: "Book a visit", prompt: "Book a visit for tomorrow" },
  { icon: "calendar", title: "My upcoming visits", prompt: "Show my upcoming visits" },
  { icon: "calendar-sync", title: "Move a visit", prompt: "Reschedule my next visit" },
];

/** Suggestions given as plain lines (the demo engine's) become cards with the line as the title. */
export function startersFrom(starters: readonly Starter[] | undefined, suggestions: readonly string[]): readonly Starter[] {
  if (starters && starters.length > 0) return starters;
  return suggestions.map((s) => ({ icon: "chat", title: s, prompt: s }));
}

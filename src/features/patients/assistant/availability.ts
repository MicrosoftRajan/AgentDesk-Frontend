/* Plan 70g (Q3): whether the live patient assistant shows. Pure, so node tests can import it.
The app switch (EXPO_PUBLIC_PATIENT_AI=1, never in demo mode) and the server's GET /ai/status
(`patient: true`, which needs AI_PATIENT_ASSISTANT=1 there and the patient's model up) must both agree.
`available` is about the staff assistant, which can use another model, so it isn't read here (plan 98).
Anything else keeps today's "coming soon" screen. */

export type PatientAiStatus = { patient?: boolean };

export function patientAiAvailable(input: { switchOn: boolean; status: PatientAiStatus | null }): boolean {
  return input.switchOn && input.status?.patient === true;
}

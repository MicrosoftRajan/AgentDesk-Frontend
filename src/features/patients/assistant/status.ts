import { useCallback } from "react";

import { authedRequest } from "@/shared/api/authed";
import { useRemoteData } from "@/shared/hooks/useRemoteData";

import { patientAiAvailable, type PatientAiStatus } from "./availability";

/* Plan 70g: is the live patient assistant open? Used by the assistant route and by the Overview's
AgentDesk AI card, which drops its "Coming soon" badge only while this says yes. Small on purpose:
it reaches none of the conversation code, so the Overview doesn't bundle the assistant.

The switch is the literal EXPO_PUBLIC_PATIENT_AI check (never in demo mode): Expo inlines it at build
time, so a build without it never asks the server and always answers "not open". */
const SWITCH_ON: boolean = process.env.EXPO_PUBLIC_PATIENT_AI === "1" && !(__DEV__ && process.env.EXPO_PUBLIC_DEMO_DATA === "1");

export function fetchPatientAiStatus(): Promise<PatientAiStatus> {
  return authedRequest<PatientAiStatus>("/api/v1/ai/status");
}

/** "loading" until the server answers; a failed call counts as not open. */
export function usePatientAiStatus(): "loading" | "open" | "closed" {
  const load = useCallback(() => (SWITCH_ON ? fetchPatientAiStatus() : Promise.resolve(null)), []);
  const status = useRemoteData(load);
  if (status.status === "loading") return "loading";
  return patientAiAvailable({ switchOn: SWITCH_ON, status: status.status === "ready" ? status.data : null }) ? "open" : "closed";
}

/** For badges: true only once the server has said the patient assistant is open. */
export function usePatientAiOpen(): boolean {
  return usePatientAiStatus() === "open";
}

import { getOwnPatient, type PatientView } from "../api/profile";

import { useRemoteData, type Remote } from "@/shared/hooks/useRemoteData";

/** The signed-in patient's record, or null when it has not been set up. Memory only. */
export function useOwnPatient(): Remote<PatientView | null> {
  return useRemoteData(getOwnPatient);
}

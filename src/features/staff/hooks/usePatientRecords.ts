import { useCallback } from "react";

import { useRemoteData, type Remote } from "@/shared/hooks/useRemoteData";
import { useLiveEvent } from "@/shared/live/LiveProvider";

import { listPatientRecords, type PatientRecordsPage } from "../api/medical-records";

/* Plan 49d. Memory only. The records event goes to the patient, not to doctors (49b), so the list
loads when the section opens, catches up on reconnect, and has a Refresh button. */

export const PATIENT_RECORDS_PAGE = 20;

export function usePatientRecords(patientId: string): Remote<PatientRecordsPage> {
  const load = useCallback(() => listPatientRecords(patientId, 1, PATIENT_RECORDS_PAGE), [patientId]);
  const remote = useRemoteData(load);
  useLiveEvent("connected", remote.refresh);
  return remote;
}

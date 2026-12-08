import { useMemo } from "react";

import { getPatient, listPatients, listPatientVisits, type PatientSort } from "../api/patients";
import { searchTerm } from "../lib/patients";
import { useSections } from "./useSections";

/* Data hooks for the staff patient screens (plan 35c). Memory only. Patient records have no live
event, so the directory and the record load on open and on Retry; the visits list refreshes on
live appointment events (coalesced by useSections). */

const NONE = [] as const;
const LIVE_VISITS = ["visits"] as const;
export const DIRECTORY_PAGE_SIZE = 20;

export function usePatientDirectory(text: string, sort: PatientSort, page: number) {
  const q = searchTerm(text);
  const loaders = useMemo(
    () => ({ list: () => listPatients({ q, sort, page, pageSize: DIRECTORY_PAGE_SIZE }) }),
    [q, sort, page],
  );
  return useSections(loaders, NONE).sections.list;
}

export function usePatientRecord(id: string) {
  const loaders = useMemo(() => ({ patient: () => getPatient(id) }), [id]);
  return useSections(loaders, NONE).sections.patient;
}

export function usePatientVisits(id: string, page: number) {
  const loaders = useMemo(() => ({ visits: () => listPatientVisits(id, page) }), [id, page]);
  return useSections(loaders, LIVE_VISITS).sections.visits;
}

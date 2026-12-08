import { useMemo } from "react";

import { getDoctorPatient, getPatientDirectory, listDoctorPatientVisits } from "../api/doctor";
import { clinicDay } from "../lib/dashboard";
import { useSections } from "./useSections";

/* Data hooks for the Doctor patient pages (plan 38d). Real API only, memory only. Lists refresh on
live appointment events (debounced, one queued refresh at most, in useSections). */

const LIVE_DIRECTORY = ["directory"] as const;
const LIVE_UPCOMING = ["upcoming"] as const;
const LIVE_PREVIOUS = ["previous"] as const;
const PREVIOUS_PAGE = 10;

export function useDoctorPatientDirectory() {
  const loaders = useMemo(() => ({ directory: () => getPatientDirectory(clinicDay(new Date()).today, new Date()) }), []);
  return useSections(loaders, LIVE_DIRECTORY).sections.directory;
}

/** One patient: the allow-listed record and upcoming visits with this doctor. */
export function useDoctorPatientRecord(id: string) {
  const loaders = useMemo(
    () => ({
      patient: () => getDoctorPatient(id),
      upcoming: () =>
        listDoctorPatientVisits(id, { status: "scheduled", from: clinicDay(new Date()).today, order: "asc", page: 1, pageSize: 20 }),
    }),
    [id],
  );
  return useSections(loaders, LIVE_UPCOMING).sections;
}

/** Earlier visits with this doctor, newest first, one page at a time (only this list reloads on paging). */
export function useDoctorPatientPrevious(id: string, page: number) {
  const loaders = useMemo(
    () => ({ previous: () => listDoctorPatientVisits(id, { to: clinicDay(new Date()).today, order: "desc", page, pageSize: PREVIOUS_PAGE }) }),
    [id, page],
  );
  return useSections(loaders, LIVE_PREVIOUS).sections.previous;
}

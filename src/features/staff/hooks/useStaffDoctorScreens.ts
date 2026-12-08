import { useMemo } from "react";

import { getDoctorSchedule, getStaffDoctor, listDoctorsPage, listDoctorUpcoming, type DoctorSort } from "../api/doctors";
import { clinicDay } from "../lib/dashboard";
import { useSections } from "./useSections";

/* Data hooks for the staff doctor screens (plan 35d). Memory only. The upcoming-visits section
refreshes on live appointment events (coalesced by useSections); profile and hours load on open. */

const NONE = [] as const;
const LIVE_UPCOMING = ["upcoming"] as const;

export function useDoctorDirectory(specialization: string | null, sort: DoctorSort, page: number) {
  const loaders = useMemo(
    () => ({ list: () => listDoctorsPage({ specialization: specialization ?? undefined, sort, page }) }),
    [specialization, sort, page],
  );
  return useSections(loaders, NONE).sections.list;
}

/** Profile, weekly hours and the next scheduled visits, loaded together; each has its own state and Retry. */
export function useDoctorRecord(id: string) {
  const loaders = useMemo(
    () => ({
      doctor: () => getStaffDoctor(id),
      schedule: () => getDoctorSchedule(id),
      upcoming: () => listDoctorUpcoming(id, clinicDay(new Date()).today),
    }),
    [id],
  );
  return useSections(loaders, LIVE_UPCOMING);
}

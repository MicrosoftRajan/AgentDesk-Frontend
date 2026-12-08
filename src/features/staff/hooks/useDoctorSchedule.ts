import { useMemo } from "react";

import { getOwnFreeTimes, getOwnSchedule } from "../api/doctor";
import { useSections } from "./useSections";

/* Data hooks for the Doctor schedule (plan 38e). Real API only, memory only. */

const NONE = [] as const;
const LIVE_FREE = ["free"] as const;

/** Own profile + weekly hours. Reloads on socket reconnect (useSections); hours don't change through appointments. */
export function useDoctorSchedule() {
  const loaders = useMemo(() => ({ own: getOwnSchedule }), []);
  return useSections(loaders, NONE).sections.own;
}

/** Free times on one date. Refreshes on live appointment changes, since a booking takes a slot. */
export function useDoctorFreeTimes(doctorId: string, date: string) {
  const loaders = useMemo(() => ({ free: () => getOwnFreeTimes(doctorId, date) }), [doctorId, date]);
  return useSections(loaders, LIVE_FREE).sections.free;
}

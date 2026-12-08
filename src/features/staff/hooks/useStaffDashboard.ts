import { useEffect, useMemo, useRef } from "react";

import { getClinicDoctors, getDayAppointments, getRecentPatients, getScheduledFrom } from "../api/dashboard";
import { clinicDay } from "../lib/dashboard";
import { useNow } from "./useNow";
import { useSections } from "./useSections";

/* The four requests behind both front-desk dashboards (plan 34). They are independent and start
together. The clinic dates are read when each request starts, and the day-based sections reload
when the clinic date (India time) changes. */
const LIVE = ["today", "later"] as const;

export function useStaffDashboard() {
  const loaders = useMemo(
    () => ({
      today: () => getDayAppointments(clinicDay(new Date()).today),
      later: () => getScheduledFrom(clinicDay(new Date()).tomorrow, 5),
      patients: () => getRecentPatients(5),
      doctors: () => getClinicDoctors(),
    }),
    [],
  );
  const { sections, reload } = useSections(loaders, LIVE);
  const now = useNow();
  const day = clinicDay(now).today;

  const shownDay = useRef(day);
  useEffect(() => {
    if (day === shownDay.current) return;
    shownDay.current = day;
    reload(LIVE);
  }, [day, reload]);

  return { sections, now, day };
}

export type StaffDashboard = ReturnType<typeof useStaffDashboard>;


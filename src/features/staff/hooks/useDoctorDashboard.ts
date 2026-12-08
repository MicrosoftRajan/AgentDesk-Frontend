import { useEffect, useMemo, useRef } from "react";

import { getDayAppointments, getScheduledFrom } from "../api/dashboard";
import { getOwnDoctor } from "../api/doctor";
import { clinicDay } from "../lib/dashboard";
import { useNow } from "./useNow";
import { useSections } from "./useSections";

/* The three requests behind the Doctor overview (plan 38b). They start together and settle on
their own. The server scopes both appointment calls to the signed-in doctor. Clinic dates are
read when each request starts; the day-based sections reload when the India date changes, and
refresh on live appointment events (debounced, one queued refresh at most, in useSections). */
const LIVE = ["today", "later"] as const;

export function useDoctorDashboard() {
  const loaders = useMemo(
    () => ({
      today: () => getDayAppointments(clinicDay(new Date()).today),
      later: () => getScheduledFrom(clinicDay(new Date()).tomorrow, 5),
      profile: () => getOwnDoctor(),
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

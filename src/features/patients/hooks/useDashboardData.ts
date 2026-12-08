import { useCallback } from "react";

import { getClinicDoctors, getRecentAppointments, getScheduledFrom } from "../api/dashboard";
import type { AppointmentView, DoctorView } from "../api/types";
import { toActivity, type ActivityItem } from "../lib/activity";
import { clinicNow, pickUpcoming } from "../lib/clinic-time";

import { useRemoteData, type Remote } from "@/shared/hooks/useRemoteData";

/** The next visit that has not started yet, or null when there is none. */
export function useUpcomingAppointment(): Remote<AppointmentView | null> {
  const load = useCallback(async () => {
    const now = new Date();
    return pickUpcoming(await getScheduledFrom(clinicNow(now).date), now);
  }, []);
  return useRemoteData(load, { live: true });
}

/** The patient's latest appointment changes, from their own appointments only. */
export function useRecentActivity(): Remote<ActivityItem[]> {
  const load = useCallback(async () => toActivity(await getRecentAppointments(6)).slice(0, 5), []);
  return useRemoteData(load, { live: true });
}

/** Active clinic doctors (no ratings, photos, or availability: the API has none). */
export function useClinicDoctors(): Remote<DoctorView[]> {
  const load = useCallback(() => getClinicDoctors(6), []);
  return useRemoteData(load);
}

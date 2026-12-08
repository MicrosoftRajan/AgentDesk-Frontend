import { useCallback } from "react";

import { useRemoteData, type Remote } from "@/shared/hooks/useRemoteData";
import { useLiveEvent } from "@/shared/live/LiveProvider";

import { getMyVisitPrescription, listMyPrescriptions, type MyPrescriptionsPage, type PatientPrescription } from "../api/prescriptions";

/* Plan 48d. Memory only. The server sends prescriptions.changed only to the visit's own patient and
doctor, right after a save commits; these refetch in the background so the list updates without a
reload. "connected" catches up on anything sent while the socket was down. */

const PAGE_SIZE = 50;

export function useMyPrescriptions(): Remote<MyPrescriptionsPage> {
  const load = useCallback(() => listMyPrescriptions({ pageSize: PAGE_SIZE }), []);
  // live: also refetches on appointment.changed (a visit's status shown on the card can change).
  const remote = useRemoteData(load, { live: true });
  useLiveEvent("prescriptions.changed", remote.refresh);
  return remote;
}

/** One visit's prescription. Only refetches for this visit's events. */
export function useVisitPrescription(appointmentId: string): Remote<PatientPrescription | null> {
  const load = useCallback(() => getMyVisitPrescription(appointmentId), [appointmentId]);
  const remote = useRemoteData(load);
  const { refresh } = remote;
  useLiveEvent(
    "prescriptions.changed",
    useCallback((e) => {
      if (e.appointmentId === appointmentId) refresh();
    }, [appointmentId, refresh]),
  );
  useLiveEvent("connected", refresh);
  return remote;
}

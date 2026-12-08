import { useMemo } from "react";

import { getConsultationPatient } from "../api/consultation";
import { listDoctorPatientVisits } from "../api/doctor";
import { getVisitPrescription, listPatientPrescriptions } from "../api/prescriptions";
import { clinicDay } from "../lib/dashboard";
import { useSections } from "./useSections";

/* Plan 48c: what the visit screen's consultation cards read. Real API only, memory only.
Visits refetch on appointment events; this visit's prescription and the earlier ones refetch (in
the background, keeping what is on screen) when a saved prescription changes. */

const LIVE_APPOINTMENT = ["visits"] as const;
const LIVE_PRESCRIPTION = { prescriptionKeys: ["prescription", "earlier"] as const };
const RECENT_VISITS = 5;
const EARLIER_PRESCRIPTIONS = 6;

export function useConsultation(appointmentId: string, patientId: string) {
  const loaders = useMemo(
    () => ({
      prescription: () => getVisitPrescription(appointmentId),
      patient: () => getConsultationPatient(patientId),
      visits: () =>
        listDoctorPatientVisits(patientId, { to: clinicDay(new Date()).today, order: "desc", page: 1, pageSize: RECENT_VISITS + 1 }),
      earlier: () => listPatientPrescriptions(patientId, 1, EARLIER_PRESCRIPTIONS + 1),
    }),
    [appointmentId, patientId],
  );
  return useSections(loaders, LIVE_APPOINTMENT, LIVE_PRESCRIPTION);
}

export { RECENT_VISITS, EARLIER_PRESCRIPTIONS };

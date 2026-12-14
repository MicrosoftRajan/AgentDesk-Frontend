import { useEffect, useMemo, useState } from "react";

import { toRemoteError, type RemoteError } from "@/shared/hooks/useRemoteData";

import { getStaffAppointment, listAppointments, listStaffDoctors, searchPatients } from "../api/appointments";
import type { PatientSummary } from "../api/types";
import { toListQuery, type AppointmentFilters } from "../lib/appointment-filters";
import { clinicDay } from "../lib/dashboard";
import { useSections } from "./useSections";

/* Data hooks for the staff appointment screens (plan 35b). Memory only. Lists and details refetch
on live appointment events through useSections, so a burst of events is one request, never several. */

const LIVE_LIST = ["list"] as const;
const LIVE_ONE = ["appointment"] as const;
const NONE = [] as const;

/** One page of appointments for the filters. The clinic date is read when the request starts. */
export function useAppointmentList(f: AppointmentFilters) {
  const { range, from, to, status, doctorId, patientId, page } = f;
  const loaders = useMemo(
    () => ({
      list: () =>
        listAppointments(toListQuery({ range, from, to, status, doctorId, patientId, page }, clinicDay(new Date()).today)),
    }),
    [range, from, to, status, doctorId, patientId, page],
  );
  return useSections(loaders, LIVE_LIST).sections.list;
}

export function useStaffAppointment(id: string) {
  const loaders = useMemo(() => ({ appointment: () => getStaffAppointment(id) }), [id]);
  return useSections(loaders, LIVE_ONE).sections.appointment;
}

/** The clinic's doctors, for filters and booking. Loaded once. */
export function useStaffDoctors() {
  const loaders = useMemo(() => ({ doctors: listStaffDoctors }), []);
  return useSections(loaders, NONE).sections.doctors;
}

export type PatientSearch =
  | { status: "idle"; results: [] }
  | { status: "loading"; results: PatientSummary[] }
  | { status: "ready"; results: PatientSummary[] }
  | { status: "error"; results: []; error: RemoteError };

export const MIN_SEARCH = 2;
const SEARCH_DEBOUNCE_MS = 300;

/** Debounced patient search. Below 2 characters nothing is sent. Only the latest answer is shown. */
export function usePatientSearch(text: string): PatientSearch {
  const q = text.trim();
  const [state, setState] = useState<PatientSearch>(() => (q.length < MIN_SEARCH ? { status: "idle", results: [] } : { status: "loading", results: [] }));
  // Plan 77: the same idle/loading transitions as before, made while rendering when the query changes (not in the effect).
  const [prevQ, setPrevQ] = useState(q);
  if (q !== prevQ) {
    setPrevQ(q);
    if (q.length < MIN_SEARCH) setState({ status: "idle", results: [] });
    else setState((prev) => ({ status: "loading", results: prev.status === "ready" ? prev.results : [] }));
  }

  useEffect(() => {
    if (q.length < MIN_SEARCH) return;
    let current = true;
    const timer = setTimeout(() => {
      searchPatients(q)
        .then((page) => {
          if (current) setState({ status: "ready", results: page.patients });
        })
        .catch((error: unknown) => {
          if (current) setState({ status: "error", results: [], error: toRemoteError(error) });
        });
    }, SEARCH_DEBOUNCE_MS);
    return () => {
      current = false;
      clearTimeout(timer);
    };
  }, [q]);

  return state;
}

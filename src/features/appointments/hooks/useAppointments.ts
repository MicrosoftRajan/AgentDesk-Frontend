import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import { toRemoteError, useRemoteData, type Remote, type RemoteError } from "@/shared/hooks/useRemoteData";
import { usePullTarget } from "@/shared/hooks/usePullToRefresh";
import { useScreenReturn } from "@/shared/hooks/useScreenReturn";
import { clinicNow } from "@/features/patients/lib/clinic-time";
import { createCoalescer, type Coalescer } from "@/shared/live/coalesce";
import { useLiveEvent } from "@/shared/live/LiveProvider";
import { LIVE_COALESCE_MS } from "@/shared/live/protocol";

import {
  getAppointment,
  getAvailability,
  getDoctor,
  getMonthAvailability,
  listDoctors,
  listMyAppointments,
  type AppointmentView,
  type Availability,
  type DoctorView,
  type MonthAvailability,
} from "../api/appointments";
import { pastOnly, upcomingOnly, visitQuery, type VisitTab } from "../lib/booking";

/* Data hooks for the appointments flow (plan 29). Memory only; live events refetch. */

export function useDoctorDirectory(): Remote<DoctorView[]> {
  const load = useCallback(async () => (await listDoctors({ pageSize: 100 })).doctors, []);
  return useRemoteData(load);
}

export function useDoctor(id: string): Remote<DoctorView> {
  const load = useCallback(() => getDoctor(id), [id]);
  return useRemoteData(load);
}

/** Free slots for one doctor and date, straight from the server. Refreshes live when anyone books,
 * moves, or cancels a visit with this doctor on this date (slots.changed). */
export function useAvailability(
  doctorId: string,
  date: string,
  /** Staff screens pass the real API fetcher so demo fixtures never reach them (plan 35b). Must be stable. */
  fetcher: (doctorId: string, date: string) => Promise<Availability> = getAvailability,
): Remote<Availability> {
  const load = useCallback(() => fetcher(doctorId, date), [doctorId, date, fetcher]);
  const remote = useRemoteData(load);
  const { refresh } = remote;
  useLiveEvent(
    "slots.changed",
    useCallback((e) => {
      if (e.doctorId === doctorId && e.date === date) refresh();
    }, [doctorId, date, refresh]),
  );
  useLiveEvent("connected", refresh);
  return remote;
}

/** Free-slot counts per date for one doctor and month (plan 54), straight from the server. Refreshes
 * live when a booking, move or cancel changes a date in that month. */
export function useMonthAvailability(doctorId: string, month: string): Remote<MonthAvailability> {
  const load = useCallback(() => getMonthAvailability(doctorId, month), [doctorId, month]);
  const remote = useRemoteData(load);
  const { refresh } = remote;
  useLiveEvent(
    "slots.changed",
    useCallback((e) => {
      if (e.doctorId === doctorId && e.date.startsWith(month)) refresh();
    }, [doctorId, month, refresh]),
  );
  useLiveEvent("connected", refresh);
  return remote;
}

/** One appointment (the patient's own). Live: refetches when it changes. */
export function useAppointment(id: string): Remote<AppointmentView> {
  const load = useCallback(() => getAppointment(id), [id]);
  const remote = useRemoteData(load);
  const { refresh } = remote;
  useLiveEvent(
    "appointment.changed",
    useCallback((e) => {
      if (e.appointmentId === id) refresh();
    }, [id, refresh]),
  );
  useLiveEvent("connected", refresh);
  return remote;
}

export type VisitsState = {
  status: "loading" | "ready" | "error";
  items: AppointmentView[];
  error: RemoteError | null;
  hasMore: boolean;
  loadingMore: boolean;
  loadMore: () => void;
  reload: () => void;
};

/** A paged My Visits tab. Any change to the patient's appointments reloads the first pages live. */
export function useMyVisits(tab: VisitTab): VisitsState {
  const [items, setItems] = useState<AppointmentView[]>([]);
  const [status, setStatus] = useState<VisitsState["status"]>("loading");
  const [error, setError] = useState<RemoteError | null>(null);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [loadingMore, setLoadingMore] = useState(false);
  const run = useRef(0);
  /* Plan 77: a fresh tag per tab. Until a load for this tag settles, the tab shows loading, in the
  same render as the switch (no setState inside the effect), exactly as before. */
  const tag = useMemo(() => ({ tab }), [tab]);
  const [settledFor, setSettledFor] = useState<object | null>(null);

  // Every state update here happens after the request settles, never synchronously.
  const requestPages = useCallback(
    (upTo: number, background: boolean): Promise<void> => {
      const id = ++run.current;
      const now = new Date();
      const today = clinicNow(now).date;
      return Promise.all(Array.from({ length: upTo }, (_, i) => listMyAppointments(visitQuery(tab, today, i + 1)))).then(
        (pages) => {
          if (id !== run.current) return;
          const all = pages.flatMap((p) => p.appointments);
          setItems(tab === "upcoming" ? upcomingOnly(all, now) : pastOnly(all, now));
          setTotalPages(pages[0]?.pagination.totalPages ?? 1);
          setPage(upTo);
          setError(null);
          setStatus("ready");
          setSettledFor(tag);
        },
        (e: unknown) => {
          if (id !== run.current) return;
          if (!background) {
            setError(toRemoteError(e));
            setStatus("error");
            setSettledFor(tag);
          }
        },
      );
    },
    [tab, tag],
  );

  // Retry, refresh, load more and live events: called from events, so showing loading first is fine.
  const fetchPages = useCallback(
    (upTo: number, background: boolean) => {
      if (!background) setStatus("loading");
      return requestPages(upTo, background);
    },
    [requestPages],
  );

  useEffect(() => {
    void requestPages(1, false);
  }, [requestPages]);

  const pageRef = useRef(page);
  useEffect(() => {
    pageRef.current = page;
  }, [page]);
  // A burst of events (a reschedule sends two) becomes one refetch of the loaded pages (46a).
  const refetchRef = useRef(() => {});
  useEffect(() => {
    refetchRef.current = () => void fetchPages(pageRef.current, true);
  }, [fetchPages]);
  // Made in an effect, so render never touches the ref it calls through (plan 77).
  const coalescer = useRef<Coalescer | null>(null);
  useEffect(() => {
    const created = createCoalescer(() => refetchRef.current(), LIVE_COALESCE_MS);
    coalescer.current = created;
    return () => {
      created.cancel();
      coalescer.current = null;
    };
  }, []);
  const onLive = useCallback(() => coalescer.current?.trigger(), []);
  useLiveEvent("appointment.changed", onLive);
  useLiveEvent("connected", onLive);
  // Phones: catch up when the user comes back to this screen (plan 68).
  useScreenReturn(onLive);
  usePullTarget(useCallback(() => fetchPages(page, true), [fetchPages, page]));

  const loadMore = useCallback(() => {
    if (loadingMore || page >= totalPages) return;
    setLoadingMore(true);
    void fetchPages(page + 1, true).finally(() => setLoadingMore(false));
  }, [fetchPages, loadingMore, page, totalPages]);

  return {
    status: settledFor === tag ? status : "loading",
    items,
    error,
    hasMore: page < totalPages,
    loadingMore,
    loadMore,
    reload: () => void fetchPages(1, false),
  };
}

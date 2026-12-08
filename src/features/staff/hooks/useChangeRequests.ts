import { useCallback } from "react";

import { useRemoteData } from "@/shared/hooks/useRemoteData";
import { useLiveEvent } from "@/shared/live/LiveProvider";

import { getChangeRequest, getChangeRequestOptions, listChangeRequests, type ChangeRequestsQuery } from "../api/change-requests";

/* Data hooks for visit change requests (plan 55c). Memory only. They refetch in the background on the
ID-only `change_request.changed` event and on reconnect (useRemoteData's `live` covers
appointment.changed and connected). Receptionists never get this event; they don't use these screens. */

export const CHANGE_REQUESTS_PAGE_SIZE = 20;

export function useChangeRequestsPage(q: ChangeRequestsQuery) {
  const { status, emergency, page } = q;
  const load = useCallback(
    () => listChangeRequests({ status, emergency, page, pageSize: CHANGE_REQUESTS_PAGE_SIZE }),
    [status, emergency, page],
  );
  const list = useRemoteData(load, { live: true });
  useLiveEvent("change_request.changed", list.refresh);
  return list;
}

export function useChangeRequest(id: string) {
  const load = useCallback(() => getChangeRequest(id), [id]);
  const request = useRemoteData(load, { live: true });
  const { refresh } = request;
  useLiveEvent(
    "change_request.changed",
    useCallback((e: { requestId: string }) => (e.requestId === id ? refresh() : undefined), [id, refresh]),
  );
  return request;
}

/** Admin: free times for one day. Refetches when slots change anywhere (a booking or a hold elsewhere). */
export function useChangeRequestOptions(id: string, date: string) {
  const load = useCallback(() => getChangeRequestOptions(id, date), [id, date]);
  const options = useRemoteData(load);
  const { refresh } = options;
  useLiveEvent(
    "slots.changed",
    useCallback((e: { date: string }) => (e.date === date ? refresh() : undefined), [date, refresh]),
  );
  return options;
}

import { useCallback } from "react";

import { useRemoteData, type Remote } from "@/shared/hooks/useRemoteData";
import { useLiveEvent } from "@/shared/live/LiveProvider";

import { listMyRecords, type MyRecordsPage } from "../api/records";

/* Plan 49c. Memory only. The server tells only this patient when their records change (an upload
or delete, here or on another device); "connected" catches up after the socket was down. */

const PAGE_SIZE = 50;

export function useMyRecords(): Remote<MyRecordsPage> {
  const load = useCallback(() => listMyRecords({ pageSize: PAGE_SIZE }), []);
  const remote = useRemoteData(load);
  useLiveEvent("medical_records.changed", remote.refresh);
  useLiveEvent("connected", remote.refresh);
  return remote;
}

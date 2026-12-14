import { useCallback, useEffect, useRef, useState } from "react";

import { ApiError } from "@/shared/api/client";
import { createCoalescer } from "@/shared/live/coalesce";
import { useLiveEvent } from "@/shared/live/LiveProvider";
import { LIVE_COALESCE_MS } from "@/shared/live/protocol";

import { usePullTarget } from "./usePullToRefresh";
import { useScreenReturn } from "./useScreenReturn";

export type RemoteErrorKind = "offline" | "needsProfile" | "signedOut" | "server";

export type RemoteError = { kind: RemoteErrorKind; message: string; /** The server's error code, when there is one. */ code?: string };

export type RemoteState<T> =
  | { status: "loading"; data: null; error: null }
  | { status: "ready"; data: T; error: null }
  | { status: "error"; data: null; error: RemoteError };

export type Remote<T> = RemoteState<T> & {
  /** Refetch with the loading state (e.g. Retry). */
  reload: () => void;
  /** Refetch in the background, keeping what is on screen (e.g. a live event). */
  refresh: () => void;
  /** True while a background refetch runs after the first load (the old data stays on screen). */
  refreshing: boolean;
};

export function toRemoteError(error: unknown): RemoteError {
  if (error instanceof ApiError) {
    if (error.code === "NETWORK") return { kind: "offline", message: "You're offline or the server can't be reached." };
    if (error.code === "PATIENT_NOT_FOUND") return { kind: "needsProfile", message: error.message };
    if (error.status === 401) return { kind: "signedOut", message: "Your session has ended. Please sign in again." };
    return { kind: "server", message: error.message, code: error.code };
  }
  return { kind: "server", message: "Something went wrong." };
}

/**
 * Loads data once, keeps it in memory only, and refetches when the live socket reports an
 * appointment change or reconnects (events sent while it was down are lost). Nothing is stored
 * on the device. A burst of live events (a reschedule sends several) becomes one refetch (46a).
 */
export function useRemoteData<T>(load: () => Promise<T>, options: { live?: boolean } = {}): Remote<T> {
  const [state, setState] = useState<RemoteState<T>>({ status: "loading", data: null, error: null });
  const [refreshing, setRefreshing] = useState(false);
  const loadRef = useRef(load);
  const run = useRef(0);

  const fetchNow = useCallback((background: boolean) => {
    const id = ++run.current;
    if (background) setRefreshing(true);
    else setState({ status: "loading", data: null, error: null });
    return loadRef
      .current()
      .then((data) => {
        if (id === run.current) setState({ status: "ready", data, error: null });
      })
      .catch((error: unknown) => {
        // A failed background refresh keeps the data already on screen.
        if (id !== run.current) return;
        setState((prev) => (background && prev.status === "ready" ? prev : { status: "error", data: null, error: toRemoteError(error) }));
      })
      .finally(() => {
        if (id === run.current) setRefreshing(false);
      });
  }, []);

  // Fetches on mount and again whenever the loader changes (e.g. a new date or doctor). Callers
  // memoize their loader with useCallback, so this does not refetch on every render.
  useEffect(() => {
    loadRef.current = load;
    void fetchNow(false);
  }, [load, fetchNow]);

  const live = options.live ?? false;
  const [coalescer] = useState(() => createCoalescer(() => void fetchNow(true), LIVE_COALESCE_MS));
  useEffect(() => () => coalescer.cancel(), [coalescer]);
  const onLive = useCallback(() => {
    if (live) coalescer.trigger();
  }, [live, coalescer]);
  useLiveEvent("appointment.changed", onLive);
  useLiveEvent("connected", onLive);
  // Phones: catch up when the user comes back to this screen (plan 68).
  useScreenReturn(coalescer.trigger);
  usePullTarget(useCallback(() => fetchNow(true), [fetchNow]));

  const reload = useCallback(() => void fetchNow(false), [fetchNow]);
  const refresh = useCallback(() => void fetchNow(true), [fetchNow]);

  return { ...state, reload, refresh, refreshing } as Remote<T>;
}

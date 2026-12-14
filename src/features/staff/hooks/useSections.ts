import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import { toRemoteError, type RemoteState } from "@/shared/hooks/useRemoteData";
import { usePullTarget } from "@/shared/hooks/usePullToRefresh";
import { useScreenReturn } from "@/shared/hooks/useScreenReturn";
import { useLiveEvent } from "@/shared/live/LiveProvider";

import { createSectionRunner } from "../lib/section-runner";

/* Loads several independent dashboard sections at once (plan 34).
   - All sections start together (Promise.allSettled), and each settles on its own, so one
     failure never blanks another section.
   - Each section has its own loading / ready / error state and its own Retry.
   - A section never has two requests in flight: a live event that arrives mid-request is
     queued and runs once after it, however many events came in.
   - Live events are debounced, and a failed background refresh keeps what is on screen.
   Data lives in memory only. */

export type Section<T> = RemoteState<T> & {
  /** Refetch this section with its loading state (Retry). */
  reload: () => void;
  /** True while a background refresh runs; the old data stays on screen. */
  refreshing: boolean;
};

type Loaders = Record<string, () => Promise<unknown>>;
type Sections<L extends Loaders> = { [K in keyof L]: Section<Awaited<ReturnType<L[K]>>> };
type Entry = { state: RemoteState<unknown>; refreshing: boolean };

const LIVE_DEBOUNCE_MS = 400;
const LOADING: RemoteState<unknown> = { status: "loading", data: null, error: null };

/**
 * `loaders` must be stable (useMemo). `liveKeys` lists the sections that refetch when an
 * appointment changes; every section refetches when the live socket reconnects, because
 * events sent while it was down are lost.
 */
export function useSections<L extends Loaders>(
  loaders: L,
  liveKeys: readonly (keyof L & string)[],
  /** Plan 48c: sections that also refetch (in the background) when a saved prescription changes. */
  options: { prescriptionKeys?: readonly (keyof L & string)[] } = {},
): { sections: Sections<L>; reload: (which: readonly (keyof L & string)[]) => void } {
  const keys = useMemo(() => Object.keys(loaders) as (keyof L & string)[], [loaders]);
  const [entries, setEntries] = useState<Record<string, Entry>>(() =>
    Object.fromEntries(keys.map((k) => [k, { state: LOADING, refreshing: false }])),
  );
  const patch = useCallback((key: string, next: (prev: Entry) => Entry) => {
    setEntries((all) => ({ ...all, [key]: next(all[key] ?? { state: LOADING, refreshing: false }) }));
  }, []);

  // One runner per loader set: it owns in-flight tracking and queuing (lib/section-runner.ts).
  const runner = useMemo(
    () =>
      createSectionRunner(loaders, {
        onStart: (key, background) =>
          patch(key, (prev) => (background ? { ...prev, refreshing: true } : { state: LOADING, refreshing: false })),
        onSettle: (key, outcome, background) =>
          patch(key, (prev) => {
            if (outcome.ok) return { state: { status: "ready", data: outcome.data, error: null }, refreshing: false };
            // A failed background refresh keeps the data already on screen.
            if (background && prev.state.status === "ready") return { ...prev, refreshing: false };
            return { state: { status: "error", data: null, error: toRemoteError(outcome.error) }, refreshing: false };
          }),
      }),
    [loaders, patch],
  );

  /** Starts the given sections together. A section already loading is queued (background) or skipped (Retry). */
  const load = useCallback((which: readonly string[], background: boolean) => runner.load(which, background), [runner]);

  useEffect(() => {
    runner.start();
    void runner.load(keys, false);
    return () => runner.stop();
  }, [keys, runner]);

  // Debounced live refresh: a burst of events becomes one background refetch per section.
  const pending = useRef(new Set<string>());
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const schedule = useCallback(
    (which: readonly string[]) => {
      for (const key of which) pending.current.add(key);
      if (timer.current) return;
      timer.current = setTimeout(() => {
        timer.current = null;
        const next = [...pending.current];
        pending.current.clear();
        void load(next, true);
      }, LIVE_DEBOUNCE_MS);
    },
    [load],
  );
  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
    },
    [],
  );

  const onAppointment = useCallback(() => schedule(liveKeys), [schedule, liveKeys]);
  const onReconnect = useCallback(() => schedule(keys), [schedule, keys]);
  const prescriptionKeys = options.prescriptionKeys;
  const onPrescription = useCallback(() => {
    if (prescriptionKeys && prescriptionKeys.length > 0) schedule(prescriptionKeys);
  }, [schedule, prescriptionKeys]);
  useLiveEvent("appointment.changed", onAppointment);
  useLiveEvent("prescriptions.changed", onPrescription);
  useLiveEvent("connected", onReconnect);
  // Phones: catch up when the user comes back to this screen (plan 68).
  useScreenReturn(onReconnect);
  usePullTarget(useCallback(() => load(keys, true), [load, keys]));

  const sections = useMemo(() => {
    const out: Record<string, Section<unknown>> = {};
    for (const key of keys) {
      const entry = entries[key] ?? { state: LOADING, refreshing: false };
      out[key] = { ...entry.state, refreshing: entry.refreshing, reload: () => void load([key], false) } as Section<unknown>;
    }
    return out as Sections<L>;
  }, [keys, entries, load]);

  /** Stable: reloads the given sections with their loading state. */
  const reload = useCallback((which: readonly (keyof L & string)[]) => void load(which, false), [load]);

  return { sections, reload };
}

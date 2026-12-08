/* Plan 46a. Collapses a burst of live events into one refetch.

One reschedule sends two appointment.changed events (old and new visit) plus slots.changed, and a
reconnect sends "connected" on top. Without this, each event would start its own request. The
first call starts a short window; every call inside it is folded into one run at the end.

Pure and timer-injectable so it can be tested with node:test. */

export type Coalescer = {
  /* Ask for a run. Runs once, `ms` after the first call of the burst. */
  trigger(): void;
  /* Drops a pending run (unmount). */
  cancel(): void;
};

type Timers = {
  set: (fn: () => void, ms: number) => unknown;
  clear: (handle: unknown) => void;
};

const realTimers: Timers = {
  set: (fn, ms) => setTimeout(fn, ms),
  clear: (handle) => clearTimeout(handle as ReturnType<typeof setTimeout>),
};

export function createCoalescer(run: () => void, ms: number, timers: Timers = realTimers): Coalescer {
  let handle: unknown = null;
  return {
    trigger() {
      if (handle !== null) return;
      handle = timers.set(() => {
        handle = null;
        run();
      }, ms);
    },
    cancel() {
      if (handle === null) return;
      timers.clear(handle);
      handle = null;
    },
  };
}

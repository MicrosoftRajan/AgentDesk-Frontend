/* Runs independent dashboard loaders (plan 34). Pure (no React), so it is unit-tested.
   - load(keys) starts every key together and resolves when all have settled (Promise.allSettled):
     one failure never stops another key.
   - A key never has two requests in flight. A background load for a busy key is queued and runs
     once after the current request, however many times it was asked for. A foreground load
     (Retry) for a busy key is dropped: the request already running will answer it. */

export type Outcome = { ok: true; data: unknown } | { ok: false; error: unknown };

export type RunnerCallbacks = {
  onStart: (key: string, background: boolean) => void;
  onSettle: (key: string, outcome: Outcome, background: boolean) => void;
};

export function createSectionRunner(loaders: Record<string, () => Promise<unknown>>, callbacks: RunnerCallbacks) {
  const inFlight = new Set<string>();
  const queued = new Set<string>();
  let stopped = false;

  async function runOne(key: string, background: boolean): Promise<void> {
    const loader = loaders[key];
    if (!loader || stopped) return;
    inFlight.add(key);
    callbacks.onStart(key, background);
    let outcome: Outcome;
    try {
      outcome = { ok: true, data: await loader() };
    } catch (error) {
      outcome = { ok: false, error };
    } finally {
      inFlight.delete(key);
    }
    if (!stopped) callbacks.onSettle(key, outcome, background);
    if (queued.delete(key) && !stopped) await runOne(key, true);
  }

  function load(keys: readonly string[], background: boolean): Promise<PromiseSettledResult<void>[]> {
    const start = keys.filter((key) => {
      if (!inFlight.has(key)) return true;
      if (background) queued.add(key);
      return false;
    });
    return Promise.allSettled(start.map((key) => runOne(key, background)));
  }

  return {
    load,
    isLoading: (key: string) => inFlight.has(key),
    /** Stops callbacks and queued reloads (unmount). Requests already sent finish silently. */
    stop() {
      stopped = true;
      queued.clear();
    },
    start() {
      stopped = false;
    },
  };
}

export type SectionRunner = ReturnType<typeof createSectionRunner>;

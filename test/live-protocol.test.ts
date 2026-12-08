/// <reference types="node" />
/* Live updates on the app side (plan 46a): event parsing, close codes, backoff, burst coalescing,
and static checks that keep demo data, device storage and live wiring in line. Run with `npm test`. */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";

import { createCoalescer } from "../src/shared/live/coalesce.ts";
import {
  backoffDelay,
  CLOSE_INVALID_MESSAGE,
  CLOSE_INVALID_TOKEN,
  CLOSE_TOO_MANY,
  closeAction,
  LIVE_COALESCE_MS,
  MAX_BACKOFF_MS,
  parseEvent,
} from "../src/shared/live/protocol.ts";

const read = (p: string) => readFileSync(p, "utf8");
const ID = "3a000000-0000-4000-8000-000000000001";

describe("parseEvent (46a)", () => {
  it("accepts the four server events and ready, keeping only the known ID fields", () => {
    assert.equal(parseEvent(JSON.stringify({ type: "ready" })), "ready");
    assert.deepEqual(parseEvent(JSON.stringify({ type: "appointment.changed", appointmentId: ID })), { type: "appointment.changed", appointmentId: ID });
    assert.deepEqual(parseEvent(JSON.stringify({ type: "slots.changed", doctorId: ID, date: "2026-11-27" })), {
      type: "slots.changed",
      doctorId: ID,
      date: "2026-11-27",
    });
    assert.deepEqual(parseEvent(JSON.stringify({ type: "ai_action.changed", actionId: ID })), { type: "ai_action.changed", actionId: ID });
    assert.deepEqual(parseEvent(JSON.stringify({ type: "notifications.changed" })), { type: "notifications.changed" });
    // Plan 54: the patient's own favourites changed on another device. Extra fields are dropped.
    assert.deepEqual(parseEvent(JSON.stringify({ type: "favourites.changed", doctorId: ID })), { type: "favourites.changed" });
    // Extra fields never reach a screen.
    assert.deepEqual(parseEvent(JSON.stringify({ type: "appointment.changed", appointmentId: ID, fullName: "X" })), {
      type: "appointment.changed",
      appointmentId: ID,
    });
  });

  it("drops anything unknown or malformed", () => {
    for (const raw of [
      "not json",
      "null",
      "42",
      JSON.stringify([]),
      JSON.stringify({ type: "patient.deleted", id: ID }),
      JSON.stringify({ type: "appointment.changed" }),
      JSON.stringify({ type: "appointment.changed", appointmentId: 7 }),
      JSON.stringify({ type: "appointment.changed", appointmentId: "" }),
      JSON.stringify({ type: "slots.changed", doctorId: ID, date: "tomorrow" }),
      JSON.stringify({ type: "ai_action.changed" }),
    ]) {
      assert.equal(parseEvent(raw), null, raw);
    }
    assert.equal(parseEvent(undefined), null);
    assert.equal(parseEvent(new ArrayBuffer(4)), null);
  });
});

describe("close codes and backoff (46a)", () => {
  it("matches the server's close codes", () => {
    const server = read("../backend/src/modules/live/live.server.ts");
    assert.match(server, new RegExp(`invalidMessage: ${CLOSE_INVALID_MESSAGE}`));
    assert.match(server, new RegExp(`invalidToken: ${CLOSE_INVALID_TOKEN}`));
    assert.match(server, new RegExp(`tooManySockets: ${CLOSE_TOO_MANY}`));
  });

  it("refreshes on 4401, stops on 4400, slows down on 4429, retries otherwise", () => {
    assert.equal(closeAction(4401), "refresh");
    assert.equal(closeAction(4400), "stop");
    assert.equal(closeAction(4429), "retry-slow");
    for (const code of [1000, 1001, 1006, 1009, 1011]) assert.equal(closeAction(code), "retry", String(code));
  });

  it("backs off exponentially with jitter, capped at 30 s", () => {
    assert.equal(backoffDelay(0, 0), 500);
    assert.equal(backoffDelay(0, 1), 1_000);
    assert.equal(backoffDelay(3, 1), 8_000);
    assert.equal(backoffDelay(10, 1), MAX_BACKOFF_MS);
    assert.equal(backoffDelay(10, 0), MAX_BACKOFF_MS / 2);
    for (let a = 0; a < 20; a++) {
      const d = backoffDelay(a);
      assert.ok(d > 0 && d <= MAX_BACKOFF_MS, `attempt ${a}: ${d}`);
    }
  });
});

describe("createCoalescer (46a)", () => {
  function fakeTimers() {
    const queue = new Map<number, () => void>();
    let next = 0;
    return {
      timers: {
        set: (fn: () => void) => {
          queue.set(++next, fn);
          return next;
        },
        clear: (h: unknown) => void queue.delete(h as number),
      },
      flush() {
        const fns = [...queue.values()];
        queue.clear();
        fns.forEach((f) => f());
      },
      pending: () => queue.size,
    };
  }

  it("folds a burst (reschedule: old + new + slots + reconnect) into one refetch", () => {
    const t = fakeTimers();
    let runs = 0;
    const c = createCoalescer(() => runs++, LIVE_COALESCE_MS, t.timers);
    for (let i = 0; i < 4; i++) c.trigger();
    assert.equal(t.pending(), 1);
    t.flush();
    assert.equal(runs, 1);
    // A later event starts a new window.
    c.trigger();
    t.flush();
    assert.equal(runs, 2);
  });

  it("cancel drops the pending run (screen closed)", () => {
    const t = fakeTimers();
    let runs = 0;
    const c = createCoalescer(() => runs++, LIVE_COALESCE_MS, t.timers);
    c.trigger();
    c.cancel();
    t.flush();
    assert.equal(runs, 0);
    c.cancel(); // harmless when nothing is pending
  });

  it("uses the same window as the staff screens", () => {
    assert.match(read("src/features/staff/hooks/useSections.ts"), new RegExp(`LIVE_DEBOUNCE_MS = ${LIVE_COALESCE_MS}`));
  });
});

describe("live wiring (46a, static)", () => {
  const provider = read("src/shared/live/LiveProvider.tsx");

  it("LiveProvider uses the tested protocol and reconnects on foreground", () => {
    assert.match(provider, /from "@\/shared\/live\/protocol"/);
    assert.match(provider, /closeAction\(closeEvent\.code\)/);
    assert.match(provider, /backoffDelay\(attempt\)/);
    assert.match(provider, /AppState\.addEventListener\("change"/);
    assert.match(provider, /appState\.remove\(\)/);
    // Signs in with the token only: the client never names its role, user or subscriptions.
    assert.match(provider, /JSON\.stringify\(\{ type: "auth", token \}\)/);
  });

  it("demo events are only wired under the literal demo guard", () => {
    assert.match(provider, /if \(!\(__DEV__ && process\.env\.EXPO_PUBLIC_DEMO_DATA === "1"\)\) return;\s+const sink/);
  });

  it("live hooks coalesce bursts", () => {
    assert.match(read("src/shared/hooks/useRemoteData.ts"), /createCoalescer\(/);
    assert.match(read("src/features/appointments/hooks/useAppointments.ts"), /createCoalescer\(/);
  });

  it("the device keeps only the session: tokens in SecureStore on native, nothing else", () => {
    const session = read("src/shared/auth/session.ts");
    assert.match(session, /require\("expo-secure-store"\)/);
    assert.match(session, /const secure: SecureStore \| null = isWeb \? null :/);
    assert.match(session, /JSON\.stringify\(\{ accessToken: session\.accessToken, refreshToken: session\.refreshToken \}\)/);
    assert.match(read("src/shared/auth/AuthProvider.tsx"), /await hydrateSession\(\);\s+const session = readSession\(\);/);
    for (const f of ["src/shared/live/LiveProvider.tsx", "src/shared/live/protocol.ts", "src/shared/live/coalesce.ts", "src/shared/hooks/useRemoteData.ts"]) {
      assert.ok(!/AsyncStorage|localStorage|SecureStore|console\./.test(read(f)), f);
    }
  });
});

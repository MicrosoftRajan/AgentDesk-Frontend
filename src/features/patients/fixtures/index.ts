import { isDemoDataEnabled } from "./demo-mode";
import type { DemoData } from "./types";

export type { DemoData, DemoMedicalRecord, DemoNotification, DemoPayment, DemoPrescription } from "./types";

/* Development-only demo data (plan 31).
The `require` sits behind a literal `__DEV__ && process.env.EXPO_PUBLIC_DEMO_DATA === "1"` check:
in a production build Metro replaces `__DEV__` with `false` and removes the branch before it
collects dependencies, so `./data` is never bundled. Keep that check literal and keep `./data`
imported only here. Turn it on with `EXPO_PUBLIC_DEMO_DATA=1 npx expo start`. */
function load(): DemoData | null {
  if (__DEV__ && process.env.EXPO_PUBLIC_DEMO_DATA === "1") {
    if (!isDemoDataEnabled({ dev: __DEV__, flag: process.env.EXPO_PUBLIC_DEMO_DATA })) return null;
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    return (require("./data") as typeof import("./data")).demoData;
  }
  return null;
}

const DEMO = load();

/** That kind's sample records when demo mode is on; otherwise null (show the real/pending screen). */
export function useDemoData<K extends keyof DemoData>(kind: K): DemoData[K] | null {
  return DEMO ? DEMO[kind] : null;
}

/* ---- Sample doctors and visits (plan 33) ---------------------------------------------------- */

/** True only in a development build started with EXPO_PUBLIC_DEMO_DATA=1. A constant `false` in production. */
export const DEMO_MODE: boolean =
  __DEV__ && process.env.EXPO_PUBLIC_DEMO_DATA === "1" && isDemoDataEnabled({ dev: __DEV__, flag: process.env.EXPO_PUBLIC_DEMO_DATA });

let clinic: import("./demo-clinic").DemoClinic | null | undefined;

/** The in-memory demo clinic, or null (use the real API). Only the 11 appointment and dashboard API
 * functions call this, as their first line. Same literal guard as above, so production builds drop
 * demo-clinic, its sample data and these wiring requires entirely. */
export function demoClinic(): import("./demo-clinic").DemoClinic | null {
  if (__DEV__ && process.env.EXPO_PUBLIC_DEMO_DATA === "1") {
    if (!isDemoDataEnabled({ dev: __DEV__, flag: process.env.EXPO_PUBLIC_DEMO_DATA })) return null;
    if (clinic === undefined) {
      /* eslint-disable @typescript-eslint/no-require-imports */
      const { createDemoClinic } = require("./demo-clinic") as typeof import("./demo-clinic");
      const { getOwnPatient } = require("../api/profile") as typeof import("../api/profile");
      const { emitLocalLiveEvent } = require("@/shared/live/LiveProvider") as typeof import("@/shared/live/LiveProvider");
      const { ApiError } = require("@/shared/api/client") as typeof import("@/shared/api/client");
      /* eslint-enable @typescript-eslint/no-require-imports */
      clinic = createDemoClinic({
        now: () => new Date(),
        verifyPatient: getOwnPatient,
        emit: emitLocalLiveEvent,
        makeError: (status, code, message, details, alternatives) => new ApiError(status, code, message, details, alternatives),
      });
    }
    return clinic;
  }
  return null;
}

/** The success message to show: the sample wording in demo mode, the real wording otherwise. The
 * sample wording is loaded behind the literal guard, so production bundles do not contain it. */
export function demoText(real: string, sample: import("./labels").SampleTextKey): string {
  if (__DEV__ && process.env.EXPO_PUBLIC_DEMO_DATA === "1") {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    if (DEMO_MODE) return (require("./labels") as typeof import("./labels")).SAMPLE_TEXT[sample];
  }
  return real;
}

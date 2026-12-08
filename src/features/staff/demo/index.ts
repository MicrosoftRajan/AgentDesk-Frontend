import { isStaffDemoEnabled } from "./mode";
import type { StaffDemoStore } from "./store";

export type { StaffDemoStore } from "./store";

/* Staff sample data (plan 36). This file is the only way in.

Development demo mode only. The store and its data are loaded behind a literal check,
`__DEV__ && process.env.EXPO_PUBLIC_DEMO_DATA === "1"`. In a production build Metro replaces
`__DEV__` with `false` and removes the branch, so `./store` and `./seed` are never bundled.

The store is not tied to the sign-in session. It survives sign-out within one app session, and a
page reload or app restart resets it. It is kept apart from the patient demo fixtures.

It never touches real appointments. */

/** True only in a development build started with EXPO_PUBLIC_DEMO_DATA=1. A constant `false` in production. */
export const STAFF_DEMO_MODE: boolean =
  __DEV__ && process.env.EXPO_PUBLIC_DEMO_DATA === "1" && isStaffDemoEnabled({ dev: __DEV__, flag: process.env.EXPO_PUBLIC_DEMO_DATA });

let store: StaffDemoStore | null | undefined;

/** The shared staff sample store, or null when demo mode is off. */
export function staffDemo(): StaffDemoStore | null {
  if (__DEV__ && process.env.EXPO_PUBLIC_DEMO_DATA === "1") {
    if (!isStaffDemoEnabled({ dev: __DEV__, flag: process.env.EXPO_PUBLIC_DEMO_DATA })) return null;
    if (store === undefined) {
      /* eslint-disable @typescript-eslint/no-require-imports */
      const { createStaffDemoStore } = require("./store") as typeof import("./store");
      const { seedStaffDemo } = require("./seed") as typeof import("./seed");
      /* eslint-enable @typescript-eslint/no-require-imports */
      store = createStaffDemoStore({ now: () => new Date(), seed: seedStaffDemo });
    }
    return store;
  }
  return null;
}

let doctorStore: StaffDemoStore | null | undefined;

/** Plan 38c: the Doctor workspace's own sample store (its sample doctor, patients and visits), or
null when demo mode is off. Separate from `staffDemo()` so front-desk sample data never changes.
Same loading rule: required only behind the literal demo guard, so production never bundles it. */
export function doctorDemo(): StaffDemoStore | null {
  if (__DEV__ && process.env.EXPO_PUBLIC_DEMO_DATA === "1") {
    if (!isStaffDemoEnabled({ dev: __DEV__, flag: process.env.EXPO_PUBLIC_DEMO_DATA })) return null;
    if (doctorStore === undefined) {
      /* eslint-disable @typescript-eslint/no-require-imports */
      const { createStaffDemoStore } = require("./store") as typeof import("./store");
      const { seedDoctorDemo } = require("./doctor-seed") as typeof import("./doctor-seed");
      /* eslint-enable @typescript-eslint/no-require-imports */
      doctorStore = createStaffDemoStore({ now: () => new Date(), seed: seedDoctorDemo });
    }
    return doctorStore;
  }
  return null;
}


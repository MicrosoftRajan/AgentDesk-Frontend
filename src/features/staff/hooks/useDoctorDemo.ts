import { useSyncExternalStore } from "react";

import { doctorDemo } from "../demo";
import type { StaffDemoState } from "../demo/types";

/* React access to the Doctor workspace's sample store (plan 38c). Null, and inert, when demo mode is off. */

const noSubscribe = () => () => {};
const noSnapshot = () => null;

export function useDoctorDemoState(): StaffDemoState | null {
  const store = doctorDemo();
  return useSyncExternalStore(store?.subscribe ?? noSubscribe, store?.getSnapshot ?? noSnapshot, store?.getSnapshot ?? noSnapshot);
}

/** The sample doctor's id, read from the Doctor store (its only doctor), so no sample id is written into screen code
and production bundles stay free of it. "" when demo mode is off, which matches nothing. */
export function sampleSelfDoctorId(state: StaffDemoState | null): string {
  return state?.doctors[0]?.id ?? "";
}


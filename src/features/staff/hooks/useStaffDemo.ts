import { useEffect, useSyncExternalStore } from "react";

import { useAuth } from "@/shared/auth/AuthProvider";

import { staffDemo } from "../demo";
import type { Actor, StaffDemoState, StaffRole } from "../demo/types";

/* React access to the shared staff sample store (plan 36b). Every screen reads the same store, so a
decision appears in the queue, the detail page and the sidebar count at once. With demo mode off,
these hooks return null and do nothing. */

const noSubscribe = () => () => {};
const noSnapshot = () => null;

export function useStaffDemoState(): StaffDemoState | null {
  const store = staffDemo();
  return useSyncExternalStore(store?.subscribe ?? noSubscribe, store?.getSnapshot ?? noSnapshot, store?.getSnapshot ?? noSnapshot);
}

/** Expires overdue requests on screen without anyone pressing anything. */
export function useExpiryTicker(ms = 15_000): void {
  useEffect(() => {
    const store = staffDemo();
    if (!store) return;
    store.tick();
    const id = setInterval(() => store.tick(), ms);
    return () => clearInterval(id);
  }, [ms]);
}

/** The signed-in staff member as an actor. The id stays in memory; it is never shown or sent anywhere. */
export function useActor(role: StaffRole): Actor | null {
  const { user } = useAuth();
  return user ? { userId: user.id, role } : null;
}

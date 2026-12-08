import { createContext, useContext, useEffect, type ReactNode } from "react";
import {
  cancelAnimation,
  Easing,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withTiming,
  type SharedValue,
} from "react-native-reanimated";

import { useReducedMotion } from "@/shared/hooks/useReducedMotion";
import { curves, motion } from "@/shared/theme";

import { shimmerTiming } from "./shimmer";

const { sweep, pause } = shimmerTiming(motion);

const ClockContext = createContext<SharedValue<number> | null>(null);

/** A 0 → 1 progress loop on the UI thread. Stopped (and cancelled on unmount) when `active` is false. */
function useClock(active: boolean): SharedValue<number> {
  const progress = useSharedValue(0);

  useEffect(() => {
    if (!active) {
      cancelAnimation(progress);
      progress.value = 0;
      return;
    }
    progress.value = 0;
    progress.value = withRepeat(
      withSequence(
        withTiming(1, { duration: sweep, easing: Easing.bezier(...curves.standard) }),
        // Rest with the band off the right edge, then jump back off the left edge unseen.
        withDelay(pause, withTiming(0, { duration: 0 })),
      ),
      -1,
      false,
    );
    return () => cancelAnimation(progress);
  }, [active, progress]);

  return progress;
}

/** One clock for every skeleton block inside it, so a whole screen runs a single loop. */
export function ShimmerClockProvider({ children }: { children: ReactNode }) {
  const reduced = useReducedMotion();
  const progress = useClock(!reduced);
  return <ClockContext.Provider value={progress}>{children}</ClockContext.Provider>;
}

/** The group's clock if there is one, otherwise a clock of this block's own. Null under Reduce Motion. */
export function useShimmerProgress(): SharedValue<number> | null {
  const reduced = useReducedMotion();
  const shared = useContext(ClockContext);
  const own = useClock(!reduced && shared === null);
  if (reduced) return null;
  return shared ?? own;
}

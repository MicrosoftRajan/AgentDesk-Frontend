import { Easing, FadeIn, FadeInDown, FadeOut, Keyframe, ReduceMotion, SlideInDown, ZoomIn } from "react-native-reanimated";

import { curves, motion, spring } from "@/shared/theme";

/*
 * Shared Reanimated entrances. All of them honour the OS Reduce Motion setting
 * (ReduceMotion.System skips straight to the final frame).
 */
const standard = Easing.bezier(...curves.standard);
const emphasized = Easing.bezier(...curves.emphasized);

/** Dialog: fade in while scaling up from 96%. */
export const dialogIn = new Keyframe({
  0: { opacity: 0, transform: [{ scale: 0.96 }] },
  100: { opacity: 1, transform: [{ scale: 1 }], easing: emphasized },
})
  .duration(motion.slow)
  .reduceMotion(ReduceMotion.System);

/** Bottom sheet: slide up from below. */
export const sheetIn = SlideInDown.duration(motion.slow).easing(emphasized).reduceMotion(ReduceMotion.System);

/** Backdrops and toasts. */
export const fadeIn = FadeIn.duration(motion.normal).easing(standard).reduceMotion(ReduceMotion.System);
export const fadeOut = FadeOut.duration(motion.fast).easing(standard).reduceMotion(ReduceMotion.System);

/** A row that appears in place (plan 50: the chosen file): a short rise while fading in. */
export const rowIn = FadeInDown.duration(motion.normal).easing(emphasized).reduceMotion(ReduceMotion.System);
export const rowOut = fadeOut;

/** A status mark settling into place (plan 50: the upload tick), on the shared spring. */
export const markIn = ZoomIn.springify()
  .damping(spring.damping)
  .stiffness(spring.stiffness)
  .mass(spring.mass)
  .reduceMotion(ReduceMotion.System);

/** Timing for animations driven from a shared value (drop-zone pulse, shake, progress bar). */
export const timingStandard = { duration: motion.normal, easing: standard };
export const timingFast = { duration: motion.fast, easing: standard };

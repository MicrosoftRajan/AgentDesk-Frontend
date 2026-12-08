import type { ReactNode } from "react";
import type { StyleProp, ViewStyle } from "react-native";
import Animated, { Easing, FadeIn, Keyframe } from "react-native-reanimated";

import { useReducedMotion } from "@/shared/hooks/useReducedMotion";
import { curves, motion } from "@/shared/theme";

/*
 * Plays a short fade-and-rise each time the page changes (remounted by `slideKey`).
 * Native uses a Reanimated Keyframe; OnboardingSlide.web.tsx does the same with framer-motion.
 * Reduced motion: a plain fade. Enter only, so the old page never holds layout space.
 */

export type OnboardingSlideProps = {
  slideKey: string;
  /** Extra delay, ms, so the picture follows the headline. */
  delay?: number;
  style?: StyleProp<ViewStyle>;
  className?: string;
  children: ReactNode;
};

function rise(delay: number) {
  return new Keyframe({
    0: { opacity: 0, transform: [{ translateY: 16 }] },
    100: { opacity: 1, transform: [{ translateY: 0 }], easing: Easing.bezier(...curves.emphasized) },
  })
    .duration(motion.slow * 2)
    .delay(delay);
}

export function OnboardingSlide({ slideKey, delay = 0, style, className, children }: OnboardingSlideProps) {
  const reduceMotion = useReducedMotion();
  const entering = reduceMotion ? FadeIn.duration(motion.normal) : rise(delay);

  return (
    <Animated.View key={slideKey} entering={entering} style={style} className={className}>
      {children}
    </Animated.View>
  );
}

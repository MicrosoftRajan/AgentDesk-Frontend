import { motion, useReducedMotion } from "framer-motion";
import { StyleSheet, View } from "react-native";

import { curves, motion as durations } from "@/shared/theme";

import type { OnboardingSlideProps } from "./OnboardingSlide";

/* Web twin of OnboardingSlide.tsx: a framer-motion fade-and-rise each time the page changes. */
export function OnboardingSlide({ slideKey, delay = 0, style, className, children }: OnboardingSlideProps) {
  const reduce = useReducedMotion();
  const flat = StyleSheet.flatten(style) ?? {};

  return (
    <motion.div
      key={slideKey}
      initial={{ opacity: 0, y: reduce ? 0 : 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={
        reduce
          ? { duration: durations.normal / 1000 }
          : { duration: (durations.slow * 2) / 1000, delay: delay / 1000, ease: curves.emphasized }
      }
      style={{ display: "flex", flexDirection: "column", flex: flat.flex as number | undefined, minHeight: 0 }}
    >
      <View style={[{ flex: flat.flex === undefined ? undefined : 1 }, style]} className={className}>
        {children}
      </View>
    </motion.div>
  );
}
